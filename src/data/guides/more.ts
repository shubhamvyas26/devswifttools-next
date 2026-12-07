/** Guides for the tool-gap batch: health calculators, aliases and the tools added after them. */
import type { G } from './index.ts';

const LOCAL: [string, string] = ['Is anything uploaded?', 'No. It runs in your browser; nothing you enter leaves this tab.'];
const DATE_FAQ: [string, string] = ['How do I write the date?', 'As year-month-day, for example 2026-01-01. Anything else is rejected with a message.'];
const NOTE = 'This is an estimate for planning, not medical advice.';

export const MORE: Record<string, G> = {
  'pregnancy-due-date': [
    `Find your estimated due date from the first day of your last period. It uses Naegele's rule, which adds 280 days and then shifts the date by how far your cycle is from 28 days. It also shows roughly when conception happened and how far along you are today. ${NOTE}`,
    ['Enter the first day of your last period as YYYY-MM-DD.', 'Enter your usual cycle length in days (28 if you are unsure).', 'Read the due date, the conception estimate and today\'s week count.'],
    ['Planning ahead with an appointment calendar', 'Checking a date a doctor gave you', 'Working out how many weeks along you are'],
    [['How accurate is the due date?', 'Only about one baby in twenty arrives on the date. Treat it as the middle of a window of a few weeks.'], DATE_FAQ, LOCAL]],
  'ovulation-calculator': [
    `Estimate your ovulation day and fertile window from the first day of your last period and your cycle length. Ovulation is placed 14 days before the next period, and the fertile window is the five days before it plus the day itself. ${NOTE}`,
    ['Enter the first day of your last period as YYYY-MM-DD.', 'Enter your cycle length in days (at least 21).', 'Read the ovulation day, the fertile window and the expected next period.'],
    ['Timing when trying to conceive', 'Understanding a regular cycle', 'Predicting the next period'],
    [['Does it work with irregular cycles?', 'The dates assume the same cycle length every time, so for irregular cycles treat them as a rough guide only.'], DATE_FAQ, LOCAL]],
  'water-intake-calculator': [
    `Get a daily water target from your body weight and how much you exercise. It uses 35 ml per kilogram, plus 350 ml for every 30 minutes of exercise, and shows the total in litres, millilitres and 250 ml glasses. ${NOTE}`,
    ['Enter your weight in kilograms.', 'Enter your daily exercise in minutes (0 if none).', 'Read the total and the number of glasses.'],
    ['Setting a daily hydration goal', 'Adjusting for training days', 'Filling a water bottle schedule'],
    [['Does food count towards the total?', 'The figure is for all fluids, and the tool does not subtract water from food. Hot weather and illness raise your needs.'], ['Can I use pounds?', 'Not here. Divide pounds by 2.205 to get kilograms first.'], LOCAL]],
  'body-fat-calculator': [
    `Estimate body fat percentage with the US Navy method, which needs only a tape measure: height, neck and waist, plus hips for women. All measurements are in centimetres. ${NOTE}`,
    ['Pick male or female.', 'Enter height, neck and waist in centimetres, and hips if you chose female.', 'Read the body fat percentage.'],
    ['Tracking progress without special equipment', 'A quick second opinion next to BMI', 'Fitness check-ins'],
    [['How accurate is it?', 'Usually within a few percentage points of a scan for average builds, and less accurate for very lean or very muscular people.'], ['Where do I measure?', 'Neck below the larynx, waist at the navel for men and the narrowest point for women, hips at the widest point.'], LOCAL]],
  'team-generator': [
    'Paste a list of names and split them into random teams of near-equal size. It is the Random Picker set to make teams, so you choose how many teams and the names are shuffled with your browser\'s secure random numbers.',
    ['Paste one name per line, or press Load sample.', 'Set how many teams you want.', 'Press Run again for a different split, then copy the result.'],
    ['Classroom and workshop groups', 'Five-a-side and pickup games', 'Hackathon and project teams'],
    [['Are the teams the same size?', 'They differ by at most one person when the names do not divide evenly.'], ['Can I get a different split?', 'Yes. Each run shuffles again.'], LOCAL]],
  'math-evaluator': [
    'Type a math expression and get the answer, one calculation per line. It is the scientific calculator under another name: functions such as sqrt, sin and ln, constants pi and e, variables you set with x = 3, and ans for the previous result.',
    ['Type one calculation per line, or press Load sample.', 'Pick degrees or radians for trigonometry.', 'Read each answer on the right.'],
    ['Checking homework or a formula', 'Quick sums with variables', 'Evaluating an expression without opening a spreadsheet'],
    [['Which functions are supported?', 'sin, cos, tan, asin, acos, atan, sinh, cosh, tanh, sqrt, cbrt, ln, log, log2, exp, abs, floor, ceil and round, plus factorials like 10!.'], ['Can I use variables?', 'Yes. Write r = 2.5 on one line and use r on the lines after it.'], LOCAL]],
};
