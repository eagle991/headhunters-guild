const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { source } = require('../tools/backend-source.cjs');

const ctx = vm.createContext({});
vm.runInContext(source(), ctx);
const now = Date.now();
const iso = ms => new Date(ms).toISOString();
const joined = iso(now - 30 * 86400000);
const week = 7 * 86400000;
const periodEnd = Math.floor(now / week) * week;
const periodStart = periodEnd - week;
const attendanceDate = iso(periodEnd - 86400000);
const id = () => crypto.randomUUID();
const names = [
  'GuildMembers', 'Users', 'Guilds', 'GuildDKP', 'GuildAuctions',
  'GuildAuctionBids', 'GuildAuctionSubscriptions', 'GuildAuctionReminders',
  'Notifications', 'GuildFinancialOperations', 'GuildTransactions',
  'GuildDKPSubmissions', 'GuildAttendance', 'GuildPenaltyRuns',
  'GuildPenaltyOverrides', 'GuildPenaltyAudit'
];
const tables = {
  GuildMembers: [['GuildID','PlayerName','Role','JoinedAt'], ['A','Leader','leader',joined]],
  Users: [['Никнейм','Пароль','Роль','Дата','Email','Status'], ['Leader','','Игрок',joined,'','active']],
  Guilds: [['ID','Name','Leader','Description','Icon','CreatedAt','DKP','MembersCount','TotalRating','Archived'], ['A','Guild A','Leader','','',joined,0,0,0,'']],
  GuildDKP: [['Nickname','GuildID','Balance','History']],
  GuildAuctions: [Array.from(ctx.guildHistorySpec_('GuildAuctions').headers)],
  GuildAuctionBids: [Array.from(ctx.guildHistorySpec_('GuildAuctionBids').headers)],
  GuildAuctionSubscriptions: [Array.from(ctx.guildHistorySpec_('GuildAuctionSubscriptions').headers)],
  GuildAuctionReminders: [['GuildID','AuctionID','Deadline','SentAt','Recipients']],
  Notifications: [['ID','Recipient','Type','Message','RelatedId','IsRead','DateCreated']],
  GuildFinancialOperations: [Array.from(ctx.guildFinancialOperationHeaders_())],
  GuildTransactions: [['GuildID','PlayerName','Amount','Type','Date','Reason']],
  GuildDKPSubmissions: [['ID','GuildID','Submitter','EventID','EventName','EventDKP','Screenshots','Nicks','Status','Date','RosterSnapshot']],
  GuildAttendance: [Array.from(ctx.guildHistorySpec_('GuildAttendance').headers)],
  GuildPenaltyRuns: [Array.from(ctx.guildLedgerSpecs_().find(x => x.name === 'GuildPenaltyRuns').headers)],
  GuildPenaltyOverrides: [Array.from(ctx.guildLedgerSpecs_().find(x => x.name === 'GuildPenaltyOverrides').headers)],
  GuildPenaltyAudit: [Array.from(ctx.guildLedgerSpecs_().find(x => x.name === 'GuildPenaltyAudit').headers)]
};

const players = Array.from({ length: 50 }, (_, i) => `P${i}`);
for (const nick of ['Leader', ...players]) {
  tables.GuildMembers.push(['A', nick, nick === 'Leader' ? 'leader' : 'member', joined]);
  tables.Users.push([nick, '', 'Игрок', joined, '', 'active']);
  tables.GuildDKP.push([nick, 'A', 1000, '[]']);
}
tables.GuildDKPSubmissions.push(['SUB-1','A','P0','EVENT-1','Рейд',15,'[]',JSON.stringify(['P0']),'pending',iso(now),'']);
tables.GuildAttendance.push(['A','ATT-1','EVENT-2','Рейд',attendanceDate,attendanceDate,'P1',joined,'missed']);
tables.GuildAuctions.push([
  'LOT-1','A','Sword',1,10,iso(now + 3600000),'active','Leader',0,'',0,
  JSON.stringify({enabled:false,base:1.5,max:5,priority:{mode:'bid_only'},lot:{type:'standard',name:'Sword',allowed:[],minAttendance:0,attendanceDays:30,repeatBanDays:0,allowRepeatSkill:false,autoExtend:false,notifications:false,extensions:0}}),
  false,iso(now),''
]);

let lockHeld = false;
let batches = 0;
let totalRequests = 0;
let onNextAtomicWrite = null;
let triggerReentry = null;
const contention = [];
ctx.createResponse = value => value;
ctx.Utilities = {
  getUuid: id,
  computeDigest: (_algorithm, value) => Array.from(crypto.createHash('sha256').update(value).digest()),
  DigestAlgorithm: { SHA_256: 'SHA_256' },
  Charset: { UTF_8: 'UTF_8' }
};
ctx.LockService = {
  getScriptLock: () => ({
    tryLock: () => {
      if (lockHeld) return false;
      lockHeld = true;
      return true;
    },
    releaseLock: () => { assert.equal(lockHeld, true); lockHeld = false; }
  })
};
ctx.SpreadsheetApp = { flush() {} };
ctx.guildMigrationPaused_ = () => false;
ctx.guildRuntimeActivated_ = () => true;
ctx.getGuildSettingsData = () => ({
  guild_auction_enabled:true, repeat_purchase_enabled:false, repeat_purchase_base:1.5,
  repeat_purchase_max:5, guild_rating_days:30, guild_auction_repeat_ban_days:0,
  guild_auction_allow_repeat_skill:false, guild_auction_auto_extend:false,
  guild_auction_notifications_enabled:true, guild_auction_priority_mode:'bid_only',
  allow_negative_balance:false, penalty_enabled:true, penalty_automatic:true,
  penalty_period_days:7, penalty_enabled_since:iso(periodStart - 86400000),
  penalty_mode:'percent', penalty_percent:10, penalty_fixed_amount:0,
  penalty_miss_percent:50
});
ctx.getSheet = name => {
  if (!tables[name]) throw new Error(`Unexpected sheet ${name}`);
  return {
    getSheetId: () => names.indexOf(name),
    getDataRange: () => ({ getValues: () => tables[name].map(row => row.slice()) }),
    getLastRow: () => tables[name].length,
    getLastColumn: () => Math.max(0, ...tables[name].map(row => row.length))
  };
};
ctx.guildAtomicWrite_ = requests => {
  if (onNextAtomicWrite) {
    const callback = onNextAtomicWrite;
    onNextAtomicWrite = null;
    callback();
  }
  batches++;
  totalRequests += requests.length;
  for (const request of requests) {
    if (request.updateCells) {
      const u = request.updateCells;
      const table = tables[names[u.start.sheetId]];
      const rowIndex = u.start.rowIndex;
      while (table[rowIndex].length < u.start.columnIndex + (u.rows[0]?.values.length || 0)) table[rowIndex].push('');
      u.rows.forEach((row, ri) => {
        const target = table[rowIndex + ri];
        row.values.forEach((value, ci) => {
          target[u.start.columnIndex + ci] = value.userEnteredValue.numberValue ?? value.userEnteredValue.stringValue ?? '';
        });
      });
    } else if (request.appendCells) {
      const u = request.appendCells;
      const table = tables[names[u.sheetId]];
      for (const row of u.rows) table.push(row.values.map(value => value.userEnteredValue.numberValue ?? value.userEnteredValue.stringValue ?? ''));
    } else {
      throw new Error('Unexpected atomic request type');
    }
  }
};

ctx.dispatchRequest_ = event => {
  const data = JSON.parse(event.postData.contents);
  if (data.action === 'bidGuildAuction') return ctx.handleBidGuildAuction(data);
  if (data.action === 'approveGuildDKP') return ctx.handleApproveGuildDKP(data);
  if (data.action === 'refundGuildPenalty') return ctx.handleRefundGuildPenalty(data);
  if (data.action === 'cancelGuildAuction') return ctx.handleCancelGuildAuction(data);
  throw new Error(`Unexpected action ${data.action}`);
};
const post = data => ctx.doPost({ postData: { contents: JSON.stringify(data) } });

// Eight bidders arrive together while the first bid is committing. Contending
// API calls and clock jobs must not enter the same critical section.
const bids = players.map((requester, i) => ({
  action:'bidGuildAuction', guildId:'A', requester, auctionId:'LOT-1',
  bid:10 + i * 10, expectedCost:10 + i * 10, operationId:id()
}));
let overlappingBidResponses = [];
onNextAtomicWrite = () => {
  overlappingBidResponses = bids.slice(1).map(post);
  const close = ctx.autoCloseGuildAuctions();
  const reminders = ctx.sendGuildAuctionReminders();
  const penalties = ctx.autoApplyGuildPenalties();
  triggerReentry = { close, reminders, penalties };
};
const firstBid = post(bids[0]);
assert.equal(firstBid.success, true);
assert.equal(overlappingBidResponses.length, 49);
assert(overlappingBidResponses.every(r => !r.success && /занят/i.test(r.message)));
assert.equal(JSON.stringify(triggerReentry), JSON.stringify({ close:0, reminders:0, penalties:[] }));
assert.equal(batches, 1);

const retried = bids.slice(1).map(post);
assert(retried.every(r => r.success && r.replayed === false));
assert.equal(batches, 50);
assert.equal(tables.GuildAuctionBids.length, 51);
assert.equal(tables.GuildFinancialOperations.length, 51);
assert.equal(tables.GuildAuctions[1][9], 'P49');
assert.equal(tables.GuildAuctions[1][10], 500);
assert.deepEqual(players.map(nick => tables.GuildDKP.find(r => r[0] === nick)[2]), [...Array(49).fill(1000),500]);
assert.equal(players.reduce((sum,nick) => sum + tables.GuildDKP.find(r => r[0] === nick)[2], 0), 49500);
const afterBids = JSON.stringify(tables);
assert.equal(post(bids[0]).replayed, true);
assert.equal(JSON.stringify(tables), afterBids);
assert.equal(batches, 50);

// The auction cancellation refunds the last hold exactly once.
const cancelResult = post({ action:'cancelGuildAuction', guildId:'A', auctionId:'LOT-1' });
assert.equal(cancelResult.success, true);
assert.equal(tables.GuildDKP.find(r => r[0] === 'P7')[2], 1000);
assert.equal(post({ action:'cancelGuildAuction', guildId:'A', auctionId:'LOT-1' }).success, false);
assert.equal(tables.GuildDKP.find(r => r[0] === 'P7')[2], 1000);

// A raid award is committed with the submission status and transaction row.
const award = { action:'approveGuildDKP', guildId:'A', approver:'Leader', submissionId:'SUB-1' };
let overlappingAward;
onNextAtomicWrite = () => { overlappingAward = post(award); };
const awardResult = post(award);
assert.equal(awardResult.success, true);
assert.equal(overlappingAward.success, false);
assert(/занят/i.test(overlappingAward.message));
assert.equal(tables.GuildDKP.find(r => r[0] === 'P0')[2], 1015);
assert.equal(tables.GuildDKPSubmissions[1][8], 'approved');
assert.equal(tables.GuildTransactions.filter(r => r[3] === 'event_earn' && r[5].includes('SUB-1')).length, 1);
const afterAward = JSON.stringify(tables);
const awardReplay = post(award);
assert.equal(awardReplay.success, false);
assert.match(awardReplay.message, /уже обработана/i);
assert.equal(JSON.stringify(tables), afterAward);

// Automatic penalties run under the same lock and journal the period. A second
// trigger run is a no-op for that member/period.
let nestedPenaltyRun;
onNextAtomicWrite = () => { nestedPenaltyRun = ctx.autoApplyGuildPenalties(); };
const penaltyRun = ctx.autoApplyGuildPenalties();
assert.equal(penaltyRun.length, 1);
assert.equal(penaltyRun[0].success, true);
assert.equal(JSON.stringify(nestedPenaltyRun), '[]');
const p1 = tables.GuildDKP.find(r => r[0] === 'P1');
assert.equal(p1[2], 900);
assert.equal(tables.GuildPenaltyRuns.length, 2);
const runId = tables.GuildPenaltyRuns[1][9];
const penaltyAfter = JSON.stringify(tables);
const penaltyRepeat = ctx.autoApplyGuildPenalties();
assert.equal(penaltyRepeat.length, 1);
assert.equal(penaltyRepeat[0].success, true);
assert.equal(penaltyRepeat[0].results.length, 0);
assert.equal(JSON.stringify(tables), penaltyAfter);

// Two refund attempts overlap. The second is rejected while the first commits;
// its retry sees the refund audit and cannot credit DKP again.
const refund = {
  action:'refundGuildPenalty', guildId:'A', requester:'Leader', targetPlayer:'P1',
  joined, runId, reason:'Проверка возврата после тестового штрафа'
};
let overlappingRefund;
onNextAtomicWrite = () => { overlappingRefund = post(refund); };
const refundResult = post(refund);
assert.equal(refundResult.success, true);
assert.equal(refundResult.amount, 100);
assert.equal(overlappingRefund.success, false);
assert(/занят/i.test(overlappingRefund.message));
assert.equal(tables.GuildDKP.find(r => r[0] === 'P1')[2], 1000);
const refundReplay = post(refund);
assert.equal(refundReplay.success, true);
assert.equal(refundReplay.unchanged, true);
assert.equal(tables.GuildDKP.find(r => r[0] === 'P1')[2], 1000);
assert.equal(JSON.parse(tables.GuildDKP.find(r => r[0] === 'P1')[3]).filter(h => h.type === 'guild_penalty_refund' && h.runId === runId).length, 1);
assert.equal(tables.GuildPenaltyAudit.filter(r => r[1] === 'refund' && r[2] === runId).length, 1);

// The clock handlers are repeat-safe after the lock is released as well.
const expiredRules = JSON.stringify({enabled:false,base:1.5,max:5,priority:{mode:'bid_only'},lot:{type:'standard',name:'Expired',allowed:[],minAttendance:0,attendanceDays:30,repeatBanDays:0,allowRepeatSkill:false,autoExtend:false,notifications:false,extensions:0}});
tables.GuildAuctions.push(['LOT-EXPIRED','A','Expired',1,1,iso(now - 60000),'active','Leader',0,'',0,expiredRules,false,iso(now - 3600000),'']);
assert.equal(ctx.autoCloseGuildAuctions(), 1);
assert.equal(tables.GuildAuctions.find(r => r[0] === 'LOT-EXPIRED')[6], 'no_bids');
assert.equal(ctx.autoCloseGuildAuctions(), 0);

const reminderRules = JSON.stringify({enabled:false,base:1.5,max:5,priority:{mode:'bid_only'},lot:{type:'standard',name:'Reminder',allowed:[],minAttendance:0,attendanceDays:30,repeatBanDays:0,allowRepeatSkill:false,autoExtend:false,notifications:true,extensions:0}});
tables.GuildAuctions.push(['LOT-REMINDER','A','Reminder',1,1,iso(now + 5 * 60000),'active','Leader',0,'',0,reminderRules,false,iso(now),'']);
tables.GuildAuctionSubscriptions.push(['A','LOT-REMINDER','P2',joined,true,iso(now)]);
const notificationsBeforeReminder = tables.Notifications.length;
assert.equal(ctx.sendGuildAuctionReminders(), 1);
assert.equal(tables.GuildAuctionReminders.length, 2);
assert.equal(tables.Notifications.length, notificationsBeforeReminder + 1);
assert.equal(ctx.sendGuildAuctionReminders(), 0);
assert.equal(tables.GuildAuctionReminders.length, 2);
assert.equal(tables.Notifications.length, notificationsBeforeReminder + 1);

console.log(JSON.stringify({
  test:'v18 financial concurrency and trigger regression (mock)',
  simultaneousBidRequests:bids.length,
  overlappingRequestsRejected:overlappingBidResponses.length,
  committedBidOperations:tables.GuildAuctionBids.length - 1,
  financialReceipts:tables.GuildFinancialOperations.length - 1,
  eventAwards:tables.GuildTransactions.filter(r => r[3] === 'event_earn').length,
  penaltyRuns:tables.GuildPenaltyRuns.length - 1,
  penaltyRefunds:tables.GuildPenaltyAudit.filter(r => r[1] === 'refund').length,
  atomicBatches:batches,
  atomicRequests:totalRequests,
  triggers:['autoCloseGuildAuctions','sendGuildAuctionReminders','autoApplyGuildPenalties'],
  mode:'local Node.js VM with mocked LockService and Sheets; not a live Google Apps Script load test'
}));
