"use client";
import {useState} from "react";
import {OperationalRecords} from "@/components/dashboard/OperationalRecords";
import TrainerFeedbackForm from "@/components/dashboard/TrainerFeedbackForm";
export default function Page(){const [revision,setRevision]=useState(0);return <div className="space-y-5"><TrainerFeedbackForm onSaved={()=>setRevision(x=>x+1)}/><OperationalRecords key={revision} kind="feedback"/></div>;}
