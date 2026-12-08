import type { Intel } from '@hailmary/types';
import { NextAction } from './NextAction';
import { SharedLearningActions } from './SharedLearningActions';

export function LearningReturnPanel({onStartResource}:{onStartResource:(resource:Intel)=>void}){
  return <div id="my-learning"><SharedLearningActions/><details className="mb-4"><summary>Optional Library resource suggestions</summary><NextAction onStartResource={onStartResource}/></details></div>;
}