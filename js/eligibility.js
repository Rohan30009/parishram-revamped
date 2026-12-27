// Shared policy for NEW scored QB practice and original-question flashcards.
// Untagged legacy keys remain usable, not certified independently verified.
(function(g){
  function text(x){return typeof x==="string"?x.trim():x==null?"":String(x).trim();}
  function eligible(q){
    return !!(q&&q.id&&!q.defective&&!["unverified","provisional","dropped","defective_ocr","defective_withdrawn"].includes(q.answerStatus)&&!["needs_source_review","review_candidate","official_drop"].includes(q.qaStatus)&&/^[ABCD]$/.test(q.answer||"")&&text(q.stem).length>=10&&["A","B","C","D"].every(k=>text(q.options?.[k]))&&!/\b(question dropped|dropped by|cancelled question|ambiguous question)\b/i.test(text(q.stem)+" "+text(q.expl)));
  }
  // Since 7.11 every question that can be practised can also be scored, best-estimated answers included (owner's decision,
  // 27 Dec 2026). They keep their label. New papers still arrive as "unverified" and stay out until someone clears them.
  function scored(q){return eligible(q);}
  g.SukaphaEligibility={eligible,scored};
})(window);
