export interface CatalogueCourse {
  id: string; title: string; category: string; prerequisites: string; outcome: string;
  status: 'preview' | 'planned'; href?: string;
}
export interface StudyBlock {
  id: string; enrollmentId: string; applicationId?: string; title: string; startsAt: string; minutes: number;
  kind: 'study' | 'review' | 'practice' | 'application'; status: 'scheduled' | 'cancelled';
}
export interface PlannerState { wishlist: string[]; skillWishlist?: string[]; blocks: StudyBlock[]; weeklyMinutes: number; dailyReviewMinutes?:number }
export interface PlannerSnapshot { revision: number; state: PlannerState }
export const emptyPlanner = (): PlannerState => ({wishlist:[],blocks:[],weeklyMinutes:240});
