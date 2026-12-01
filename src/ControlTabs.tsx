import {useId,useState,type ReactNode,type KeyboardEvent} from 'react';

type Item={key:string;label:string;content:ReactNode};

/** Local navigation only: changing pages never changes the animation settings. */
export function ControlTabs({items}:{items:Item[]}){
  const id=useId();
  const [selected,setSelected]=useState(items[0].key);
  const onKeyDown=(event:KeyboardEvent<HTMLButtonElement>,index:number)=>{
    const next=event.key==='ArrowRight'?(index+1)%items.length:
      event.key==='ArrowLeft'?(index+items.length-1)%items.length:
      event.key==='Home'?0:event.key==='End'?items.length-1:-1;
    if(next<0)return;
    event.preventDefault();setSelected(items[next].key);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };
  return <div className="control-tabs">
    <div className="control-tab-list" role="tablist" aria-label="画面参数分类">
      {items.map((item,index)=><button key={item.key} type="button" role="tab" id={`${id}-${item.key}-tab`}
        aria-selected={selected===item.key} aria-controls={`${id}-${item.key}-panel`} tabIndex={selected===item.key?0:-1}
        onKeyDown={event=>onKeyDown(event,index)} onClick={()=>setSelected(item.key)}>{item.label}</button>)}
    </div>
    {items.map(item=><div key={item.key} className="control-tab-panel" role="tabpanel" id={`${id}-${item.key}-panel`}
      aria-labelledby={`${id}-${item.key}-tab`} hidden={selected!==item.key}>{item.content}</div>)}
  </div>;
}
