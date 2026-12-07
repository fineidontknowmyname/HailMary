export interface CommunitySnapshot { title:string;brief:string;programmeId:string;version:string;taskId:string;rubric:string[];artifacts:{label:string;url:string}[];question:string;projectRevision:number }
export interface CommunityMember {userId:string;alias:string;role:'peer'|'collaborator'|'mentor';status:'requested'|'active'|'declined'|'revoked'|'left'}
export interface CommunityNote {id:string;alias:string;kind:'peer-feedback'|'collaboration-note'|'mentorship-note';revision:number;body:string|null;hidden:boolean;removed:boolean;canRemove:boolean;createdAt:string}
export interface CommunityRoom {id:string;owner:boolean;revision:number;status:'open'|'closed'|'restricted'|'withdrawn';title:string;snapshot:CommunitySnapshot|null;projectId:string|null;members:CommunityMember[];notes:CommunityNote[];inviteExpiresAt:string|null}
export interface CommunityWorkspace {rooms:CommunityRoom[];reports:{id:string;roomId:string;status:string;outcome:string|null;note:string|null}[];moderator:boolean}
export interface CommunityReport {id:string;roomId:string;noteId:string|null;reason:string;note:string;createdAt:string;snapshot:CommunitySnapshot|null;reportedBody:string|null;roomStatus:string}
