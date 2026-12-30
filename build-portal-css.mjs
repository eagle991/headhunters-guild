// Assemble the fixed main portal style. Run node build-portal-css.mjs after changing a CSS source.
// Preserve order: component styles supply structural rules; the later fixed portal styles override them.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const sources=[
  "style.css",
  "confirm-dialog.css",
  "image-editor.css",
  "role-preview.css",
  "admin-layout.css",
  "gaming-portal-layout.css",
  "portal-design.css",
  "portal-rewards.css",
  "guild-branding.css",
  "guild-freeze.css",
  "portal-compact-design.css",
  "guild-card-art.css",
  "community.css",
  "site-admin-compact.css",
  "layout-polish.css",
  "hero-polish.css",
  "dkp-ledger-fit.css",
  "shortcut-cards.css",
  "gear-grid-compact.css",
  "typography.css",
  "management-color-compact.css",
  "guild-management-compact.css",
  "header-metrics.css",
  "completed-raids.css",
  "home-wide-layout.css",
  "player-catalog-tabs.css",
  "social-feed.css",
  "character-social-links.css",
  "action-feedback.css",
  "progress-charts.css",
  "auction-card-overlap.css",
  "responsive-density.css",
  "universal-profile.css",
  "guild-loot-mode.css",
  "guild-terminology.css",
  "universal-events.css",
  "event-attendance.css" ,
  "email-auth.css"
];
const out='/* Generated main game portal stylesheet. Rebuild with node build-portal-css.mjs. */\n:root {color-scheme: dark; background: #081522;}\n'+sources.map(name=>'\n/* Source: '+name+' */\n'+fs.readFileSync(path.join(root,name),'utf8')+'\n').join('');
fs.writeFileSync(path.join(root,'portal-main.css'),out);
