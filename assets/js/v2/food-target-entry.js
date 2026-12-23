import {t,tr} from '../i18n.js';

// Build the affected captions from exact dictionary templates, not post-render text guessing.
export function dailyGoalCaption(label){return t('Дневная цель{0}','')+(label?' · '+tr(label):'')}
export function calorieTargetCaption(amount){return amount==null?tr('ккал'):t('из {0} ккал',amount)}
export const calorieAmount=amount=>t('{0} ккал',amount);
export function goalSummaryCaption(label,amount){return amount==null?tr('не задано'):`${tr(label)} · ${calorieAmount(amount)}`}

// Layout and focus for the existing form. Values, validation and saving remain in food-ui.
export function syncFoodTargetButton(summary,detail){
  const button=summary.querySelector('#fgear');
  if(!button)return;
  button.setAttribute('aria-controls',detail.id);
  button.setAttribute('aria-expanded',String(detail.open));
}
export function bindFoodTargetEntry(summary,detail){
  const form=detail.querySelector('form');
  const choices=form.querySelector('#p_goal').closest('.f');
  const rate=form.querySelector('#p_rate').closest('.f');
  rate.classList.add('ux-food-target-rate');
  form.prepend(choices,rate);
  const sync=()=>syncFoodTargetButton(summary,detail);
  detail.addEventListener('toggle',sync);
  const focusGoal=()=>{
    const selected=choices.querySelector('button[aria-pressed=true]')||choices.querySelector('button');
    if(!selected)return;
    selected.focus({preventScroll:true});
    selected.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  };
  // Раскрытие строки «Цель и норма калорий» сразу ставит фокус на выбранную цель.
  detail.querySelector('summary').addEventListener('click',()=>{
    if(!detail.open)requestAnimationFrame(()=>{if(detail.open)focusGoal()});
  });
  summary.addEventListener('click',event=>{
    if(!event.target.closest('#fgear'))return;
    detail.open=true;sync();focusGoal();
  });
}
