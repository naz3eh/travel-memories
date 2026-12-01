"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Passport = dynamic(() => import("./LandingDemoContent").then(m => m.LandingPassport), {ssr:false});
const ClassReveal = dynamic(() => import("./LandingDemoContent").then(m => m.LandingClassReveal), {ssr:false});

function Demo({kind}:{kind:"passport"|"class"}) {
  const anchor=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(!anchor.current)return;
    if(!("IntersectionObserver" in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect();}
    },{rootMargin:"200px"});
    observer.observe(anchor.current);
    return ()=>observer.disconnect();
  },[]);
  return <div ref={anchor} style={{minHeight:kind==="passport"?480:600}}>
    {visible ? kind==="passport" ? <Passport/> : <ClassReveal/> : <p className="journal-support">{kind==="passport"?"Your stamps, page by page.":"A traveller class that feels like you."}</p>}
  </div>;
}
export function LandingPassport(){return <Demo kind="passport"/>;}
export function LandingClassReveal(){return <Demo kind="class"/>;}
