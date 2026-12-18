"use client";
import {useState} from "react";
import Link from "next/link";
import {OperationalRecords} from "@/components/dashboard/OperationalRecords";
const sections=[{id:"users",label:"Users"},{id:"assessments",label:"Assessments"},{id:"transactions",label:"Transactions"},{id:"content",label:"Content"}] as const;
export default function Page(){const [section,setSection]=useState<(typeof sections)[number]["id"]>("users");return <div className="space-y-5"><header><h1 className="text-2xl font-semibold text-primary">Platform operations</h1><p className="text-sm text-grey-60">Read live records subject to your current server permissions. Use existing governed management workflows for mutations.</p></header><nav aria-label="Operations modules" className="flex flex-wrap gap-2">{sections.map(s=><button type="button" key={s.id} aria-pressed={section===s.id} onClick={()=>setSection(s.id)} className={`rounded-lg border px-4 py-2 text-sm ${section===s.id?"bg-secondary text-white":"bg-white"}`}>{s.label}</button>)}<Link className="rounded-lg border px-4 py-2 text-sm" href="/super-admin/platform">Operator settings</Link></nav><OperationalRecords key={section} kind={section}/></div>;}
