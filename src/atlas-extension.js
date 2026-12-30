  // The investigation view and the fixed teaching sequence have separate time and dimensions.
  const research=__RESEARCH__;
  function closeLesson(){
    $('guided-stage').replaceChildren();
    $('guided-stage').hidden=true;
    $('atlas-lab').hidden=false;
    $('lab-explanation').hidden=false;
    $('lab-assumptions').hidden=false;
  }
  function lessonMode(spec,guide){
    closeLesson();
    const record=research[spec.id];
    const frame=$('guided-stage');
    $('watch-mode').setAttribute('aria-pressed',String(guide));
    $('lab-mode').setAttribute('aria-pressed',String(!guide));
    if(!guide){
      if(engine&&activeSpec)syncUIAndRender();
      return;
    }
    playing=false;
    lastFrameTs=0;
    $('atlas-lab').hidden=true;
    $('lab-explanation').hidden=true;
    $('lab-assumptions').hidden=true;
    frame.hidden=false;
    const sheet=document.createElement('iframe');
    sheet.title=record.label+' 공정 따라보기';
    sheet.dataset.kind=record.demo;
    sheet.srcdoc=__GUIDE_HTML__;
    frame.append(sheet);
  }
  function lessonSources(spec,startDual){
    const record=research[spec.id],box=$('observations'),section=$('investigate');
    $('mode-row').hidden=!record.demo;
    $('watch-mode').textContent=record.label+' 따라보기';
    $('watch-mode').onclick=()=>lessonMode(spec,true);
    $('lab-mode').onclick=()=>lessonMode(spec,false);
    const hasVideos=!!record.videos.length;
    box.hidden=!hasVideos;
    section.open=false;
    section.hidden=!hasVideos;
    $('video-list').replaceChildren();
    for(const [kind,id,times,memo] of record.videos){
      const item=document.createElement('li');
      const tag=document.createElement('b');
      tag.textContent=kind;
      item.append(tag);
      for(const seconds of times){
        const a=document.createElement('a');
        a.href='https://www.youtube.com/watch?v='+id+'&t='+seconds+'s';
        a.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' ↗';
        a.target='_blank';a.rel='noreferrer noopener';item.append(a);
      }
      const memoEl=document.createElement('span');
      if(window.SVG2D?.fmtMathHtml)memoEl.innerHTML=window.SVG2D.fmtMathHtml(memo);
      else memoEl.textContent=memo;
      item.append(memoEl);
      $('video-list').append(item);
    }
    if(record.demo)lessonMode(spec,!startDual);
  }
