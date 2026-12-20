import {expect} from '../fixtures.js';

export const currentWorkoutExercise = page => page.locator('#lv_list .lvx:visible');
export async function chooseWorkoutExercise(page,index){
  await page.locator(`#lv_exercises [data-live-ex="${index}"]`).click();
  await expect(currentWorkoutExercise(page)).toHaveAttribute('data-i',String(index));
  return currentWorkoutExercise(page);
}
export async function showWorkoutTable(page){
  const exercise=currentWorkoutExercise(page), card=exercise.locator('.lv-set-card');
  if(await card.getAttribute('data-view')==='table')return exercise;
  const control=exercise.locator('.lv-mode [data-live-mode="table"]');
  if(await control.isVisible())await control.click();
  else{
    await exercise.locator('[data-more]').click();
    await exercise.locator('.lvmenu [data-live-mode="table"]').click();
  }
  await expect(card).toHaveAttribute('data-view','table');
  return exercise;
}
export async function openWorkoutExerciseMenu(exercise){
  const trigger=exercise.locator('[data-more]');
  if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
  await expect(exercise.locator('.lvmenu')).toBeVisible();
}
export async function confirmLiveWorkout(page){
  await page.locator('#lv_done:visible, #lv_set_action[data-live-action="finish"]:visible').first().click();
  await expect(page.locator('#lvend')).toBeVisible();
  await expect(page.locator('#lve_h')).toHaveText('Завершить тренировку?');
  await page.locator('#lve_asis').click();
}
