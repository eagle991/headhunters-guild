// Editor-only, read-only capacity diagnostic. Approximate UTF-8 bytes, not quota enforcement.
function summarizePropertyStorage_(values) {
  const bytes = s => Utilities.newBlob(String(s)).getBytes().length;
  const result = {estimatedBytes:0, count:0, auctionJournalBytes:0, auctionJournalCount:0, largestValueBytes:0};
  Object.keys(values).forEach(k => {
    const n=bytes(values[k]), total=bytes(k)+n;
    result.count++; result.estimatedBytes+=total;
    result.largestValueBytes=Math.max(result.largestValueBytes,n);
    if(k.indexOf('RF_AUCTION_EDIT_')===0 || k.indexOf('RF_AUCTION_ARCHIVE_')===0) {
      result.auctionJournalCount++; result.auctionJournalBytes+=total;
    }
  });
  result.reviewRecommended=result.estimatedBytes>=400000 || result.largestValueBytes>=8000;
  return result;
}
function auditPropertyStorage() {
  const result=summarizePropertyStorage_(PropertiesService.getScriptProperties().getProperties());
  console.log(JSON.stringify(result));
  return result;
}
