// Usage: npm run seed:catalogue
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const WorkoutCategory = require('../models/WorkoutCategory');
const Exercise = require('../models/Exercise');
const WorkoutPlan = require('../models/WorkoutPlan');
const Counter = require('../models/Counter');

const CATEGORIES = ['Strength', 'Cardio', 'HIIT', 'Mobility'];
// [name, category, muscle, equipment, difficulty, instructions, active?]
const EXERCISES = [
  ['Barbell Back Squat', 'Strength', 'Legs', 'Barbell', 'Beginner', 'Set the bar on your upper back, brace your core, lower until thighs are parallel, then drive up through your heels.'],
  ['Bench Press', 'Strength', 'Chest', 'Barbell', 'Beginner', 'Lie on the bench, lower the bar to mid chest with control, then press up until your arms are straight.'],
  ['Pull-Up', 'Strength', 'Back', 'Bodyweight', 'Intermediate', 'Hang from the bar, pull your chest towards it, then lower slowly to full arm extension.'],
  ['Overhead Press', 'Strength', 'Shoulders', 'Barbell', 'Beginner', 'Press the bar from shoulder height to overhead, keeping your core tight and ribs down.'],
  ['Deadlift', 'Strength', 'Back', 'Barbell', 'Intermediate', 'Keep the bar close, hinge at the hips, flatten your back and stand up by driving through the floor.'],
  ['Barbell Row', 'Strength', 'Back', 'Barbell', 'Intermediate', 'Hinge forward, pull the bar to your lower ribs and lower it under control.'],
  ['Dumbbell Lunge', 'Strength', 'Legs', 'Dumbbells', 'Beginner', 'Step forward, lower your back knee towards the floor, then push back to the start.'],
  ['Plank', 'Strength', 'Core', 'Mat', 'Beginner', 'Hold a straight line from head to heels on your forearms, squeezing your core and glutes.'],
  ['Treadmill Intervals', 'Cardio', 'Full body', 'Treadmill', 'Beginner', 'Alternate hard running efforts with easy walking or jogging recoveries.'],
  ['Rowing Machine', 'Cardio', 'Full body', 'Rower', 'Beginner', 'Drive with the legs first, then lean back and pull the handle to your ribs; reverse to return.'],
  ['Cycling Intervals', 'Cardio', 'Legs', 'Bike', 'Beginner', 'Alternate high-resistance efforts with easy spinning to recover.'],
  ['Easy Run', 'Cardio', 'Full body', 'Bodyweight', 'Beginner', 'Run at a conversational pace, relaxed shoulders and short quick steps.'],
  ['Burpees', 'HIIT', 'Full body', 'Bodyweight', 'Intermediate', 'Drop to a push-up, jump your feet in, then explode up into a jump.'],
  ['Kettlebell Swing', 'HIIT', 'Hips', 'Kettlebell', 'Intermediate', 'Hinge at the hips and snap them forward to swing the kettlebell to chest height.'],
  ['Mountain Climbers', 'HIIT', 'Core', 'Bodyweight', 'Beginner', 'From a high plank, drive your knees towards your chest quickly and alternately.'],
  ['Jump Squats', 'HIIT', 'Legs', 'Bodyweight', 'Intermediate', 'Squat down, then jump explosively and land softly back into the squat.'],
  ['Cat-Cow Stretch', 'Mobility', 'Spine', 'Mat', 'Beginner', 'On hands and knees, alternate arching and rounding your spine with your breath.', false],
  ['Hip Flexor Stretch', 'Mobility', 'Hips', 'Mat', 'Beginner', 'Kneel in a lunge, tuck your pelvis and gently shift forward until you feel a stretch.'],
  ["Child's Pose", 'Mobility', 'Back', 'Mat', 'Beginner', 'Sit back onto your heels, reach your arms forward and relax your forehead down.'],
  ['Shoulder Rolls', 'Mobility', 'Shoulders', 'Bodyweight', 'Beginner', 'Roll your shoulders slowly forwards and backwards through full circles.'],
];
// [name, category, level, [[exercise, sets, reps]...], active, description]
const PLANS = [
  ['Full Body Strength', 'Strength', 'Intermediate', [['Barbell Back Squat', 4, 8], ['Bench Press', 4, 8], ['Pull-Up', 3, 10], ['Overhead Press', 3, 8]], true, 'A balanced three-day strength plan covering the major muscle groups.'],
  ['Beginner 5K', 'Cardio', 'Beginner', [['Easy Run', 3, 10], ['Treadmill Intervals', 4, 6], ['Cycling Intervals', 3, 8]], true, 'Build the base to run your first 5K.'],
  ['HIIT Burn 20', 'HIIT', 'Intermediate', [['Burpees', 4, 12], ['Kettlebell Swing', 4, 15], ['Mountain Climbers', 4, 30], ['Jump Squats', 4, 15]], true, 'A short, intense circuit you can finish in twenty minutes.'],
  ['Mobility Morning', 'Mobility', 'Beginner', [['Cat-Cow Stretch', 2, 10], ['Hip Flexor Stretch', 2, 6], ["Child's Pose", 2, 5], ['Shoulder Rolls', 2, 10]], true, 'Wake the body up with gentle mobility work.'],
  ['Push Pull Legs', 'Strength', 'Advanced', [['Bench Press', 5, 5], ['Barbell Row', 5, 5], ['Barbell Back Squat', 5, 5], ['Deadlift', 3, 5], ['Overhead Press', 4, 8]], true, 'A classic split for experienced lifters.'],
  ['Core Builder', 'Strength', 'Beginner', [['Plank', 3, 30], ['Mountain Climbers', 3, 20], ['Dumbbell Lunge', 3, 10]], true, 'Strengthen your core and stability.'],
  ['Rowing Intervals', 'Cardio', 'Advanced', [['Rowing Machine', 6, 4]], false, 'Hard rowing intervals for conditioning.'],
];

(async () => {
  await connectDB();
  const cat = {};
  for (const [i, name] of CATEGORIES.entries()) {
    cat[name] = await WorkoutCategory.findOneAndUpdate({ key: name.toLowerCase() }, { $setOnInsert: { name, key: name.toLowerCase(), order: i } }, { upsert: true, returnDocument: 'after' });
  }
  const ex = {};
  for (const [name, c, muscleGroup, equipment, difficulty, instructions, active = true] of EXERCISES) {
    let e = await Exercise.findOne({ name });
    if (!e) e = await Exercise.create({ name, category: cat[c]._id, muscleGroup, equipment, difficulty, instructions, active, code: `EX-${String(await Counter.next('exercise')).padStart(4, '0')}` });
    ex[name] = e;
  }
  for (const [name, c, level, items, active, description] of PLANS) {
    if (await WorkoutPlan.exists({ ownerType: 'system', name })) continue;
    await WorkoutPlan.create({ name, category: cat[c]._id, level, description, active, ownerType: 'system', exercises: items.map(([n, sets, reps]) => ({ exercise: ex[n]._id, sets, reps })) });
  }
  console.log(`✅ Catalogue ready: ${CATEGORIES.length} categories, ${EXERCISES.length} exercises, ${PLANS.length} plans`);
  await mongoose.disconnect();
})().catch((e) => { console.error('❌ Seed failed:', e.message); process.exit(1); });