"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const Passport = dynamic(() => import("./LandingDemoContent").then(m => m.LandingPassport), {ssr:false});

export function LandingPassport() {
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
  return <div ref={anchor} className="landing-passport-demo">
    {visible ? <Passport/> : <p className="journal-support">Your stamps, page by page.</p>}
  </div>;
}
