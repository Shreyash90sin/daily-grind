import type { Timestamp } from "firebase/firestore";
export interface CustomQuest { id:string; groupId:string; title:string; description:string; targetCount:number; createdBy:string; createdAt:Timestamp|null; }
export interface CodeBattle { id:string; groupId:string; title:string; description:string; problemIds:string[]; createdBy:string; createdAt:Timestamp|null; status:"open"|"closed"; }
export interface BattleParticipant { uid:string; displayName:string; username:string; joinedAt:Timestamp|null; }
export interface ProfileStats { solved:number; points:number; streak:number; easy:number; medium:number; hard:number; }
