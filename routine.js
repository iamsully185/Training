const day = (name, title, notes, groups = {}, kind = 'lift') => ({
  name, title, notes, kind,
  exercises: Object.entries(groups).flatMap(([group, rows]) => rows.map(([name, reps, rest = 90]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    group, name, reps, sets: 2, rest
  })))
});

const defaultRoutine = [
  day('Monday', 'Chest & Back', 'Dead hangs, banded stretching, light pec deck 1×15', {
    Chest: [['Incline Smith press', '6–10', 150], ['Flat plate-loaded press', '6–10', 150], ['Cable flies', '8–12']],
    Back: [['Wide-grip lat pulldowns', '6–10', 150], ['Seated cable rows', '6–10', 150], ['Cable lat pullovers', '8–12']]
  }),
  day('Tuesday', 'Arms & Shoulders', 'Dead hangs, banded stretching', {
    Biceps: [['Incline DB curls', '6–10'], ['Hammer curls', '8–12']],
    Triceps: [['Overhead triceps extensions', '8–12'], ['Single-arm cable extensions', '8–12']],
    Shoulders: [['Smith shoulder press', '6–10', 150], ['DB lateral raises', '10–15'], ['Rear-delt cable flies', '8–12']]
  }),
  day('Wednesday', 'Legs & Abs', 'Banded stretching, light squats', {
    Quads: [['Barbell squats', '6–8', 150], ['Leg extensions', '8–12']],
    'Hamstrings & Glutes': [['Romanian deadlifts', '6–10', 150], ['Leg curls', '8–12']],
    Calves: [['Standing calf raises', '10–15']],
    Abs: [['Hanging leg raises', 'Failure'], ['Cable crunches', '10–15']]
  }),
  day('Thursday', 'Active Recovery', '1–2 mile run · Light stretching', {}, 'run'),
  day('Friday', 'Upper Body', 'Dead hangs, banded stretching', {
    Chest: [['Incline Smith press', '6–10', 150], ['Pec deck flies', '8–12']],
    Back: [['Close-grip lat pulldowns', '6–10', 150], ['Seated cable rows', '6–10', 150]],
    Shoulders: [['DB lateral raises', '10–15'], ['Rear-delt cable flies', '8–12']],
    Biceps: [['Cable curls', '8–12']],
    Triceps: [['Cable pushdowns', '8–12']]
  }),
  day('Saturday', 'Lower Body & Abs', 'Banded stretching', {
    Quads: [['Barbell squats', '6–8', 150], ['Leg extensions', '8–12']],
    'Hamstrings & Glutes': [['Romanian deadlifts', '6–10', 150], ['Seated leg curls', '8–12']],
    Calves: [['Standing calf raises', '10–15']],
    Abs: [['Hanging leg raises', 'Failure'], ['Cable crunches', '10–15']]
  }),
  day('Sunday', 'Rest', 'Full recovery', {}, 'rest')
];
