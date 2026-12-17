import {distanceSummaryHTML} from './sport-distance-summary.js';

// The recorded distance is in metres and the eligible pace is per 100 m.
export const swimmingSummaryHTML=(stats,duration)=>distanceSummaryHTML(stats,duration,'swim');
