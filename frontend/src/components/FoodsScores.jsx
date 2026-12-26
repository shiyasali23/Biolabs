"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useUser } from "@/contexts/userContext";
import { SignInPanel } from "./WorkspaceEntry";
import FoodsScoreBarGraph from "./FoodsScoreBarGraph";
import styles from "./nutrition/nutrition.module.css";
export default function FoodsScores({ processedFoodsScore, handleSelectedItem }) {
  const {latestBiometrics,userDataLoading,isLogined,isSample}=useUser();
  const [showExpired,setShowExpired]=useState(false);
  // Sample dates are fixed in the past, so only real measurements can expire.
  const expired=useMemo(()=>isSample ? [] : latestBiometrics?.filter(({expiryDate})=>new Date(expiryDate)<new Date()) || [],[isSample,latestBiometrics]);
  if(userDataLoading)return <p role="status" className="bio-caption">Loading recommendations…</p>;
  if(!isLogined&&!isSample)return <SignInPanel next="/workspace/food" heading="h2"/>;
  if(!processedFoodsScore)return <div className={styles.notice}><div><h2>Recommended Foods</h2><p>Add measurements to get your rankings.</p></div><Link className="bio-button-secondary" href="/profile?tab=measurements">Add measurements</Link></div>;
  if(expired.length&&!showExpired)return <div className={styles.notice}><div><h2>Recommended Foods</h2><p>Some measurements have expired.</p></div><div className={styles.actions}><button className="bio-button-secondary" onClick={()=>setShowExpired(true)}>Review rankings</button><Link className="bio-button-primary" href="/profile?tab=measurements">Update measurements</Link></div></div>;
  return <FoodsScoreBarGraph data={processedFoodsScore} handleSelectedItem={handleSelectedItem} expiredBiometrics={expired}/>;
}
