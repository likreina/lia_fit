// Создано scripts/guide-content.mjs из файла текстов «Гида». Руками не править.
export default {
 "cats": {
  "use": "How to use",
  "progress": "How to progress",
  "recovery": "Training and recovery",
  "faq": "FAQ"
 },
 "catDesc": {
  "use": "13 pieces on how the diary works",
  "progress": "13 articles on progressive overload",
  "recovery": "12 articles on rest, warm-ups, nutrition, sleep and the cycle"
 },
 "order": {
  "use": [
   1,
   2,
   3,
   4,
   5,
   6,
   7,
   8,
   9,
   10,
   37,
   38,
   39
  ],
  "progress": [
   11,
   12,
   13,
   14,
   15,
   16,
   17,
   18,
   19,
   20,
   21,
   22,
   23
  ],
  "recovery": [
   25,
   26,
   27,
   28,
   29,
   30,
   31,
   32,
   33,
   34,
   35,
   36
  ],
  "faq": [
   24
  ]
 },
 "texts": {
  "1": {
   "n": 1,
   "title": "How the diary is organised",
   "sub": "Five sections at the bottom of the screen and what’s in each",
   "alt": "the bottom menu with five icons and labels, above it the subsection row “Log · Programs · Exercises”.",
   "short": "five sections with subsections inside; the week starts on Monday.",
   "related": [
    2
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "p",
     "v": "There are five sections at the bottom of the screen. Some have subsections, shown as a row under the title."
    },
    {
     "t": "cards",
     "v": [
      [
       "Today",
       "the plan for the day, the “Start workout” button, the “Quick log” block (food, water, measurement, steps, cycle), wellbeing and the week."
      ],
      [
       "Workouts",
       "“Log”, “Programs” and “Exercises” (a reference with technique)."
      ],
      [
       "Nutrition",
       "the food “Diary” and “Recipes”."
      ],
      [
       "Progress",
       "“Overview”, “Strength”, “Muscles”, “Recovery”, “Weight & measurements”, “Steps”."
      ],
      [
       "Profile",
       "questionnaire, gyms, settings, “Health”, “Supplements and vitamins”, “Cycle”."
      ]
     ]
    },
    {
     "t": "p",
     "v": "The diary’s week starts on Monday: the weekly goal, the weeks in “Muscles” and in Excel are counted that way."
    }
   ],
   "cat": "use"
  },
  "2": {
   "n": 2,
   "title": "First steps",
   "sub": "Five minutes so the diary counts correctly",
   "alt": "the “Profile” screen with “Questionnaire”, “Gyms” and “Settings” cards.",
   "short": "questionnaire, gyms, bands, an icon on your phone’s home screen.",
   "related": [
    1,
    10
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "Fill in the questionnaire: height, weight, goal and how many times a week you train. You can change your answers in “Profile”.",
      "Add your gyms in “Profile → Gyms”. Machines differ between gyms, and the diary compares their weights only within one gym.",
      "If you train with resistance bands, add them to your profile: name, colour and resistance. Then the diary understands that a lighter band means you got stronger.",
      "On your phone, add the diary to the home screen: on iPhone “Share” → “Add to Home Screen”, on Android the browser menu → “Add to Home screen”."
     ]
    },
    {
     "t": "p",
     "v": "Entries are saved in this browser straight away; you don’t need the internet for that. To try things out first, tap the profile name in the header and choose “Test profile”. It doesn’t change your main diary."
    }
   ],
   "cat": "use"
  },
  "3": {
   "n": 3,
   "title": "A workout at the gym",
   "sub": "From the first set to saving",
   "alt": "an exercise card: name, variation line, “Last time” and “Suggestion · Apply” hints, a set table with − and + buttons, the “Mark set 1 done” button at the bottom.",
   "short": "mark your sets — only they go into the log; “Apply” takes the suggestion, but check the numbers.",
   "related": [
    6,
    5
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "Tap “Start workout” on the “Today” screen or in “Workouts → Log”.",
      "Choose the gym. You can change it until the first set is marked.",
      "Add an exercise via search or follow your coach’s program: the day’s exercises will already be listed.",
      "Above the set fields there are hints: “Coach’s plan”, “Last time” (all working sets from the last workout in the same conditions), “Record” and a “Suggestion” line with an “Apply” button.",
      "Enter the weight and reps or tap “Apply”, check the numbers and tap “Mark set 1 done” at the bottom of the screen or the tick next to the set. Only marked sets go into the log.",
      "After a set, tap “Rest” to start the timer. The −15 and +15 buttons change the time, and “Remember” saves it for this exercise. Automatic start of the timer is switched on in “Profile → Settings”.",
      "By default the “All sets” table is open. The “Set focus” switch shows the current set large.",
      "Tap “Finish”, check the number of marked sets and choose “Finish and save”."
     ]
    },
    {
     "t": "p",
     "v": "To leave without saving, tap the workout name at the top and choose “Leave without saving”. Right after leaving you can tap “Undo”."
    },
    {
     "t": "p",
     "v": "The “⋯” menu next to an exercise has: set type, “Mark all as done”, “Enter as a line”, add or remove a set, “Technique”, weight step, “Remove exercise”. The arrows button next to it is “Replace exercise”."
    }
   ],
   "cat": "use"
  },
  "4": {
   "n": 4,
   "title": "Weight, dumbbells and exercise variation",
   "sub": "How to log weight so the comparison is fair",
   "alt": "two panels side by side: “5 kg × 2 dumbbells = 10 kg” and “5 kg per arm, one dumbbell”.",
   "short": "for dumbbells, the weight of one and how many; conditions change with the variation button.",
   "related": [
    22
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "cards",
     "v": [
      [
       "Barbell and machine",
       "enter the total weight."
      ],
      [
       "Dumbbells and kettlebells",
       "enter the weight of one dumbbell and choose how many: “One” or “Two”. Two 5 kg dumbbells are 10 kg of working weight. New entries default to two dumbbells, or one when hand support or “One” is chosen."
      ],
      [
       "Variation",
       "the button under the exercise name. It holds step, hand support, grip, range of motion, machine. Barbell and dumbbells in the same exercise are different variations, each with its own history."
      ],
      [
       "Assisted pull-up machine",
       "enter the assistance, not the weight. Less assistance is harder, and that’s progress."
      ]
     ]
    },
    {
     "t": "p",
     "v": "The diary compares weight only in the same conditions: same equipment, same number of dumbbells, same machine in the same gym. If the conditions changed, you’ll see “Previous result is not comparable”, and a lower weight on a harder variation doesn’t count as a step back."
    },
    {
     "t": "p",
     "v": "If an old entry doesn’t say whether there were one or two dumbbells, the diary asks “How many dumbbells were in the set?”. Until you answer, that entry is left out of volume, records and suggestions."
    }
   ],
   "cat": "use"
  },
  "5": {
   "n": 5,
   "title": "Warm-up, working set and drop set",
   "sub": "What counts towards sets and volume",
   "alt": "a row of set labels: “W 20×10”, “70×10”, “70×10”, “D 15×8”.",
   "short": "mark warm-ups as warm-ups, then they won’t skew your stats.",
   "related": [
    3
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "p",
     "v": "The set type is changed in the “⋯” menu next to the exercise: “Working”, “Warm-up” or “Drop set”. In the set list, a warm-up is marked “W” and a drop set “D”."
    },
    {
     "t": "cards",
     "v": [
      [
       "Warm-up",
       "doesn’t count towards volume, the number of sets, records, muscle load or completing the coach’s plan."
      ],
      [
       "Working sets",
       "are the basis of everything: volume, records, weight advice, “Last time” and muscle load."
      ],
      [
       "Drop set",
       "isn’t a warm-up but working load: it counts towards volume, the number of sets and muscle load. The “D” is there so you can see it in the log."
      ]
     ]
    }
   ],
   "cat": "use"
  },
  "6": {
   "n": 6,
   "title": "Weight advice",
   "sub": "Where the number comes from and why it sometimes doesn’t appear",
   "alt": "the line “Suggestion: 42.5 kg · Apply” above an empty weight field; next to it the “Estimate for today / Target for progress” switch.",
   "short": "the suggestion is a hint, not an order; the decision is yours.",
   "related": [
    14,
    12
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "p",
     "v": "Above the weight field there’s a line “Suggestion: 42.5 kg” and an “Apply” button. The weight field itself stays empty: the weight goes into the set only after you apply it or type it in."
    },
    {
     "t": "p",
     "v": "The suggestion is based on your working sets in the same conditions and on the coach’s plan, if there is one. “Profile → Settings → Weight advice” has two modes:"
    },
    {
     "t": "cards",
     "v": [
      [
       "Estimate for today",
       "the weight you’re likely to manage the planned reps with today."
      ],
      [
       "Target for progress",
       "a weight slightly above your recent result, so you keep growing."
      ]
     ]
    },
    {
     "t": "p",
     "v": "There’s no suggestion, or it doesn’t go up, if:"
    },
    {
     "t": "ul",
     "v": [
      "the break in the exercise is longer than 21 days;",
      "last time you did fewer sets or reps than planned;",
      "the coach’s range isn’t yet filled up to the top — first add reps;",
      "the gym, machine or exercise variation changed;",
      "no weight step is set: open “⋯” → “Step” and choose how weight goes up on this equipment."
     ]
    },
    {
     "t": "p",
     "v": "The weight step is how much the − and + buttons change the weight. The diary remembers the step for each exercise separately; you can choose 1, 1.25, 2.5 or 5 kg or set your own with “Other”. Default steps:"
    },
    {
     "t": "table",
     "head": [
      "Equipment",
      "Step",
      "Why"
     ],
     "rows": [
      [
       "Barbell, Smith, hack squat and plate-loaded leg press",
       "2.5 kg",
       "1.25 kg plates on both sides"
      ],
      [
       "Plate-loaded lever machine with one loading point",
       "1.25 kg",
       "one 1.25 kg plate"
      ],
      [
       "Cable, crossover",
       "2.5 kg",
       "2.5 kg stack plates"
      ],
      [
       "Selectorised machine",
       "5 kg",
       "5 kg stack plates"
      ],
      [
       "Dumbbells",
       "1 kg",
       "dumbbells in 1 kg steps"
      ],
      [
       "Kettlebell",
       "4 kg",
       "kettlebells in 4 kg steps"
      ],
      [
       "Bodyweight, band, everything else",
       "1 kg",
       ""
      ]
     ]
    },
    {
     "t": "p",
     "v": "The suggestion doesn’t replace the coach’s weight: if the coach set a weight, that’s what will be in the field. The suggestion doesn’t know about a deload week: you or your coach choose the weights for an easy week."
    }
   ],
   "cat": "use"
  },
  "7": {
   "n": 7,
   "title": "Trainer’s program",
   "sub": "Upload a plan and follow it",
   "alt": "the “No plan / By program” switch and a program day card.",
   "short": "upload, check, train; swaps are shown in the results.",
   "related": [
    17,
    29
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "Open “Workouts → Programs” and choose “By program”.",
      "Tap “Upload program”: an Excel, PDF or CSV file, a photo or pasted text. Files are read right in the browser and aren’t sent anywhere.",
      "Check the weeks, days, exercises, sets and reps, fix any mistakes and save.",
      "On the “Today” screen, tap “Start workout”: the day’s exercises and the coach’s plan will already be there.",
      "Machine taken? Tap “Replace exercise”. The log keeps a note of the swap, and you can go back with “Back to …”."
     ]
    },
    {
     "t": "p",
     "v": "A set counts towards the plan when the reps are at least as planned and, if the coach set a weight, the weight is at least as planned. Warm-ups don’t count towards the plan. Program results are in “Workouts → Programs → Results”."
    }
   ],
   "cat": "use"
  },
  "8": {
   "n": 8,
   "title": "A past workout and importing from a file",
   "sub": "If a workout wasn’t logged in time or you’re moving an old diary",
   "alt": "the past workout form with a quick entry field “squat 3x10 40”.",
   "short": "you can add the past by hand, as text, by voice or from a file.",
   "related": [
    10
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "cards",
     "v": [
      [
       "A past workout:",
       "“Log” → “⋯” → “Add a past workout”. Set the date and add exercises. You can type, for example “squat 3x10 40”, several exercises separated by “;”, or dictate."
      ],
      [
       "Quick set entry:",
       "the “⋯” menu next to an exercise has “Enter as a line”: “3 × 10 at 40” or “5×12, 6×10”."
      ],
      [
       "From a file:",
       "“Log” → “⋯” → “Add workouts from a file”. Excel, CSV, text, PDF, photo and a backup all work. Before saving, check the dates and exercises and link unfamiliar names to exercises in the reference — then your past weights will appear."
      ]
     ]
    }
   ],
   "cat": "use"
  },
  "9": {
   "n": 9,
   "title": "Log and progress",
   "sub": "Where to see how it went",
   "alt": "the “Strength” screen with a list of exercises on the left and a chart on the right.",
   "short": "the log is what you did, “Strength” is how you’re growing, “Muscles” is what the load was.",
   "related": [
    22
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "cards",
     "v": [
      [
       "Log",
       "all workouts by day. “Summary for a period” shows totals for the chosen dates, the last 4 weeks by default."
      ],
      [
       "Progress → Strength",
       "growth in each exercise. The diary compares the best results at the start and end of the period, up to three workouts on each side. Different variations of one exercise are shown as separate rows."
      ],
      [
       "Progress → Muscles",
       "load in working sets. A set gives the main muscle 1 and the others 0.5 each. Kilograms are the second number and include only external weight, not body weight."
      ],
      [
       "Record",
       "the best result in the same conditions. The first time on a new machine is neither a record nor a step back."
      ]
     ]
    }
   ],
   "cat": "use"
  },
  "10": {
   "n": 10,
   "title": "Your data",
   "sub": "Where your entries are kept and how not to lose them",
   "alt": "the “Data and sync” card with a status and a button.",
   "short": "turn on sync or download a backup before clearing the browser.",
   "related": [
    2
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ul",
     "v": [
      "Entries are kept in this browser. If you clear the browser without a backup and sync, they’ll be lost.",
      "**Sync** between devices: “Profile → Data and sync → Sync settings”. Enter your key only there.",
      "**Backup:** “Profile” → “⋯” → “Backup”. It’s a JSON file; keep it somewhere safe. Photos, videos and drafts aren’t included.",
      "**Excel:** “Log” → “⋯” → “Download as Excel”. The file has the sheets “Log”, “Workouts”, “Weeks”, “Exercises”, “Muscles”.",
      "**Restore from a backup:** tap “Restore backup”, compare the data and choose “Replace” or “Cancel”. Entries from the backup replace the current ones rather than merging with them.",
      "**Clearing the browser:** deletes entries in this browser and unsynced changes. The synced copy and data on other devices stay. Before clearing, download a backup and save photos and videos separately."
     ]
    }
   ],
   "cat": "use"
  },
  "11": {
   "n": 11,
   "title": "What progressive overload is",
   "sub": "The body grows only if the work gradually increases",
   "alt": "a staircase of five steps labelled “reps”, “weight”, “sets”, “harder variation”, “less assistance”.",
   "short": "what you regularly make a little harder grows; weight is only one way.",
   "related": [
    12,
    20
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Muscles and tendons adapt to the load they get. As long as the load stays the same, the body has no reason to change. Progressive overload means making training a little harder, regularly."
    },
    {
     "t": "p",
     "v": "You can make it harder in different ways, not only with weight:"
    },
    {
     "t": "cards",
     "v": [
      [
       "Reps:",
       "it was 3 × 8, now it’s 3 × 10 with the same weight."
      ],
      [
       "Weight:",
       "the next step on the equipment with the same reps."
      ],
      [
       "Sets:",
       "it was 3 working sets, now it’s 4."
      ],
      [
       "A harder variation:",
       "from a step instead of the floor, without support instead of with it, full range of motion."
      ],
      [
       "Less assistance:",
       "a lighter band, less counterweight on the assisted pull-up machine."
      ]
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The diary sees all these kinds of growth. For example, it shows a move to a harder variation as “A harder variation was mastered”, not as a drop in weight."
    }
   ],
   "cat": "progress"
  },
  "12": {
   "n": 12,
   "title": "Double progression",
   "sub": "First reps up to the top of the range, then weight",
   "alt": "a stepped chart: reps rise from 8 to 12, then the weight steps up, and reps start again from 8.",
   "short": "a range gives room to grow without rushing the weight.",
   "related": [
    6,
    14
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Coaches often write a range: “3 × 8–12”. It means: choose a weight you can do at least 8 reps with in every set, and add reps until you get 12 in all sets. Then take the next weight and start again from 8."
    },
    {
     "t": "h",
     "v": "Example"
    },
    {
     "t": "ol",
     "v": [
      "Week 1: 40 kg — 10, 9, 8.",
      "Week 3: 40 kg — 12, 11, 10.",
      "Week 5: 40 kg — 12, 12, 12. Time to add weight.",
      "Week 6: 42.5 kg — 9, 8, 8. Building reps again."
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Weight advice works the same way. Until the range is filled up to the top in all working sets, the suggestion keeps the weight and asks for more reps. Once it is, it suggests the next weight by the equipment’s step."
    }
   ],
   "cat": "progress"
  },
  "13": {
   "n": 13,
   "title": "Linear progression",
   "sub": "Adding a little weight from workout to workout",
   "alt": "a straight line going up that levels off into a shelf after a few weeks.",
   "short": "fast growth at the start; when the weight stops moving, it’s time to change the method.",
   "related": [
    12,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "In linear progression, the reps are fixed, for example 3 × 5, and the weight goes up by a small step as soon as the plan is done. It works well at the start: in the first months the body adapts quickly, and the weight goes up almost every week."
    },
    {
     "t": "p",
     "v": "Sooner or later the steps come too often: the reps stop working out and technique suffers. That’s normal. Then double progression, a deload week or periodisation helps."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "If the coach set fixed reps, the suggestion is to add weight after two workouts in a row with the plan done. Earlier, if every set had at least 2 reps more than planned."
    }
   ],
   "cat": "progress"
  },
  "14": {
   "n": 14,
   "title": "When to add weight",
   "sub": "Five signs it’s time, and three that it’s too early",
   "alt": "two columns with ticks under “Time” and crosses under “Too early”.",
   "short": "add weight when the plan is done with reps to spare, and not before.",
   "related": [
    15,
    6
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "h",
     "v": "Time, if"
    },
    {
     "t": "ol",
     "v": [
      "All working sets were done with the full number of reps.",
      "The top of the coach’s range was reached.",
      "Technique doesn’t change by the last rep.",
      "There’s something left: 1–2 more reps would have been possible.",
      "It happened not once but at least twice."
     ]
    },
    {
     "t": "h",
     "v": "Too early, if"
    },
    {
     "t": "ol",
     "v": [
      "The last set was to failure, with nothing left.",
      "You did fewer sets or reps than planned.",
      "The break in this exercise is longer than three weeks."
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The diary checks the same conditions, and that’s why the suggestion sometimes doesn’t go up. The weight step depends on the equipment: 2.5 kg for a barbell (1.25 kg on each side), usually 1 kg for dumbbells, 4 kg for kettlebells. You can set your own step in the “⋯” menu → “Step”."
    }
   ],
   "cat": "progress"
  },
  "15": {
   "n": 15,
   "title": "Reps in reserve: RIR and RPE",
   "sub": "How to judge how many reps were still left",
   "alt": "a thermometer scale from 6 to 10 with RIR labels.",
   "short": "leave 1–3 reps in reserve in most sets.",
   "related": [
    14,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "**RIR** — how many reps you had left in reserve. RIR 2 means you could have done two more. RIR 0 is failure, not a single one more."
    },
    {
     "t": "p",
     "v": "**RPE** — the same thing on a scale from 1 to 10. RPE 10 is failure, RPE 9 is one rep in reserve, RPE 8 is two."
    },
    {
     "t": "table",
     "head": [
      "RPE",
      "RIR",
      "How it feels"
     ],
     "rows": [
      [
       "10",
       "0",
       "Not a single rep more"
      ],
      [
       "9",
       "1",
       "One more, and that’s it"
      ],
      [
       "8",
       "2",
       "Two more with good technique"
      ],
      [
       "7",
       "3",
       "Noticeable, but technique is easy to hold"
      ]
     ]
    },
    {
     "t": "p",
     "v": "For strength and muscle growth, a reserve of 1–3 reps is enough for most sets. Going to failure in every set tires you faster and gets in the way of the next sets."
    },
    {
     "t": "p",
     "v": "Judging your reserve is hard at first, and that’s normal. A good check is to take the last set to failure now and then and compare it with how it felt."
    }
   ],
   "cat": "progress"
  },
  "16": {
   "n": 16,
   "title": "Pyramids and different weights across sets",
   "sub": "How to grow when the sets differ",
   "alt": "three bars of different heights; only the top one grows.",
   "short": "in a pyramid, progress one set at a time.",
   "related": [
    22
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "In a pyramid the weight changes from set to set, for example 60 × 8, 70 × 6, 80 × 4. You don’t need to add weight to all sets at once. You can progress one set at a time: first the top set 80 × 5, then 82.5 × 4."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The weight of the whole pyramid isn’t raised based on one set; the suggestion is given for each set separately and isn’t filled in automatically. Strength is estimated from the best working set of the workout, and warm-ups don’t count."
    }
   ],
   "cat": "progress"
  },
  "17": {
   "n": 17,
   "title": "Periodisation",
   "sub": "Weeks and blocks with different goals",
   "alt": "a wavy load line by week with a dip in the easy week.",
   "short": "change the load by plan to grow longer and recover in time.",
   "related": [
    18,
    7
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Periodisation is a plan in which the load changes according to a set pattern rather than staying the same for months. For example, a few weeks of more reps with moderate weight, then a few weeks of fewer reps with heavier weight, then an easy week."
    },
    {
     "t": "p",
     "v": "The three most common patterns:"
    },
    {
     "t": "cards",
     "v": [
      [
       "Blocks:",
       "3–6 weeks for one goal, then a change of goal."
      ],
      [
       "Waves within the week:",
       "heavy with few reps on Monday, lighter with more reps on Thursday."
      ],
      [
       "Steps:",
       "the load rises for 3 weeks, the 4th week is easy."
      ]
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The pattern is usually set by a coach. You can upload the coach’s program in “Workouts → Programs”: the weeks and days are kept, and the diary compares what you did with the plan. The diary doesn’t build periodisation itself."
    }
   ],
   "cat": "progress"
  },
  "18": {
   "n": 18,
   "title": "Deload week",
   "sub": "Why training lighter sometimes helps",
   "alt": "four bars for four weeks, the fourth noticeably lower.",
   "short": "an easy week is part of progress, not a skipped week.",
   "related": [
    17,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Fatigue builds up gradually. A deload week lets the body recover and then keep growing. It’s often placed every 4–8 weeks, or when several workouts in a row feel harder than usual."
    },
    {
     "t": "p",
     "v": "How to deload:"
    },
    {
     "t": "ol",
     "v": [
      "Keep the same exercises.",
      "Drop about half of your working sets or reduce the weight by about 10–20%.",
      "Finish sets with plenty in reserve, no failure.",
      "After a week, return to your normal plan."
     ]
    },
    {
     "t": "p",
     "v": "Signs a deload may help: the weight stalls or drops for two or three workouts in a row, sleep gets worse, joints ache, you don’t feel like going to the gym. If pain doesn’t go away, see a doctor."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "When to deload and with which weights is your or your coach’s decision. Weight advice doesn’t plan or account for a deload week."
    }
   ],
   "cat": "progress"
  },
  "19": {
   "n": 19,
   "title": "Plateau",
   "sub": "What to check when the weight stalls",
   "alt": "a five-item checklist with ticks.",
   "short": "first check conditions and recovery, then change the program.",
   "related": [
    12,
    18,
    22
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "A plateau is several weeks without growth in one exercise. Everyone has them, and it doesn’t mean you’re doing something wrong. First check the simple things:"
    },
    {
     "t": "ol",
     "v": [
      "**Is the comparison fair?** Same gym, same machine, same number of dumbbells. The diary compares only the same conditions, and in “Strength” different variations are shown as separate rows.",
      "**Sleep and food.** Without recovery, strength doesn’t grow.",
      "**Breaks.** Missed workouts slow progress more than it seems.",
      "**Sets to failure.** Constant failure builds up fatigue.",
      "**Technique.** Has your range of motion got shorter so you can lift more?"
     ]
    },
    {
     "t": "p",
     "v": "What you can change: switch to double progression, do a deload week, change the rep range, use a similar exercise variation for a few weeks. If the plateau lasts more than a month, discuss the program with your coach."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Open “Progress → Strength” and the exercise card. If the chart jumps around, check whether different variations got mixed and choose the right row with the condition buttons."
    }
   ],
   "cat": "progress"
  },
  "20": {
   "n": 20,
   "title": "Technique before weight",
   "sub": "Progress also happens without new kilograms",
   "alt": "two figures in a lunge: from the floor and from a step, captioned “less weight — more range”.",
   "short": "movement first, kilograms second.",
   "related": [
    4,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Weight lifted with a short range of motion or a jerk isn’t the same result as weight lifted with full range and control. Good technique gives your muscles the work you train for and protects your joints."
    },
    {
     "t": "p",
     "v": "Real progress also means:"
    },
    {
     "t": "ul",
     "v": [
      "full range of motion instead of partial;",
      "stepping up from a step instead of the floor;",
      "no hand support instead of support;",
      "less assistance on the assisted pull-up machine or a lighter band;",
      "a slow, controlled lowering."
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The diary doesn’t count a lower weight on a harder variation as a step back and shows the change as “Range of motion increased” or “A harder variation was mastered”."
    },
    {
     "t": "p",
     "v": "If you feel pain in an exercise rather than muscle fatigue, stop. If the pain comes back, see a doctor."
    }
   ],
   "cat": "progress"
  },
  "21": {
   "n": 21,
   "title": "Coming back after a break",
   "sub": "What weight to start with again",
   "alt": "a line that starts lower after a gap and quickly catches up with the old level.",
   "short": "start lighter after a break, and the weight will come back.",
   "related": [
    6,
    14
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "After a holiday, illness or a busy period, strength drops a little but comes back faster than it was first built. The main thing is not to start with your old working weight."
    },
    {
     "t": "ol",
     "v": [
      "Make the first workout lighter than last time, with plenty of reps in reserve.",
      "Over the next one or two weeks, gradually return to your old weights.",
      "After illness or injury, check with a doctor first."
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "If an exercise hasn’t been done for more than 21 days, weight advice doesn’t raise the weight. You choose the weight for the first workout after a break."
    }
   ],
   "cat": "progress"
  },
  "22": {
   "n": 22,
   "title": "How to read your progress",
   "sub": "What the numbers in “Progress → Strength” mean",
   "alt": "an exercise card with two rows (“barbell”, “dumbbells”) and the label “≈1RM”.",
   "short": "compare yourself with yourself in the same conditions.",
   "related": [
    9,
    19,
    23
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "cards",
     "v": [
      [
       "≈1RM",
       "an estimate of the weight you could lift once. It’s calculated from working sets of up to 10 reps using the Brzycki formula. It’s an estimate, not a record you need to test."
      ],
      [
       "Sets of 11+ reps",
       "aren’t included in ≈1RM: for them the diary compares the weight at the same number of reps."
      ],
      [
       "Without weight",
       ", reps are compared; in holds, time."
      ],
      [
       "Growth",
       "the best results of the first and last workouts in the period, up to three on each side."
      ],
      [
       "Only the same conditions.",
       "Barbell and dumbbells, different machines, a different number of dumbbells are separate rows. No percentage is calculated between them."
      ],
      [
       "Records",
       "also only in the same conditions."
      ]
     ]
    },
    {
     "t": "p",
     "v": "If the chart jumps around, check whether different variations got mixed and choose the right row with the condition buttons on the exercise card."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "In “Muscles”, load is counted in working sets per week starting on Monday: the exercise’s main muscle gets a full set, the others get half. Warm-ups don’t count, drop sets count as working sets, body weight isn’t added."
    }
   ],
   "cat": "progress"
  },
  "23": {
   "n": 23,
   "title": "Full body or split",
   "sub": "How to choose a plan that fits your week",
   "alt": "three weekly calendars side by side: 3 days “full body”, 4 days “upper/lower”, 6 days “pull/push/legs”.",
   "short": "choose a plan by the number of workouts you actually manage.",
   "related": [
    22,
    7,
    17
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Full body means the whole body in one workout. A split divides the body into parts, and different muscles are trained on different days. There’s no best plan for everyone: the right one is the one you can keep up week after week."
    },
    {
     "t": "p",
     "v": "The main question is how many workouts a week you actually manage."
    },
    {
     "t": "cards",
     "v": [
      [
       "2–3 workouts — full body.",
       "Each muscle gets load 2–3 times a week. If one workout drops out, your muscles still aren’t left without work for the whole week. A good choice for starting out and for an irregular schedule."
      ],
      [
       "4 workouts — upper and lower.",
       "Two days for the upper body, two for legs and glutes. Each muscle works twice a week, and workouts are shorter than full body."
      ],
      [
       "5–6 workouts — a muscle-group split.",
       "For example, “pull — push — legs” in rotation. More sets per muscle per workout and more time to recover between them."
      ]
     ]
    },
    {
     "t": "p",
     "v": "A common guideline is to train each muscle about twice a week. How many working sets a muscle gets per week matters more than how they’re spread across days. A “one muscle — one day a week” plan works too, but it’s usually chosen by people who have trained for a long time."
    },
    {
     "t": "p",
     "v": "Signs a plan doesn’t fit: workouts often fall through, the same muscles keep not recovering, or a workout doesn’t fit into the time you have. Then it’s worth taking a simpler plan or one with a different number of days."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "“Progress → Muscles” shows how many working sets each muscle got in the week starting on Monday, and the “What to catch up on” block shows which muscles haven’t been loaded for a while. This helps you see whether the plan spreads the load evenly. You can keep a coach’s program in “Workouts → Programs”."
    }
   ],
   "cat": "progress"
  },
  "24": {
   "n": 24,
   "title": "FAQ",
   "sub": "",
   "alt": "none needed; a list of expandable questions.",
   "short": "",
   "related": [
    6,
    5,
    10
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "faq",
     "q": "How does the diary know what weight to suggest?",
     "a": "From your working sets in the same conditions and from the coach’s plan. In your profile you can choose “Estimate for today” or “Target for progress”."
    },
    {
     "t": "faq",
     "q": "Why didn’t a suggestion appear?",
     "a": "Usually because of a break of more than 21 days, an unfinished plan, a change of conditions or an unknown weight step. More in “Weight advice”."
    },
    {
     "t": "faq",
     "q": "What is 1RM?",
     "a": "One-rep max — the weight you can lift once. ≈1RM in the diary is an estimate from a working set of 1–10 reps."
    },
    {
     "t": "faq",
     "q": "Why “kg per arm”?",
     "a": "Enter the weight of one dumbbell and say how many there were. Two 5 kg dumbbells are 10 kg of working weight."
    },
    {
     "t": "faq",
     "q": "Does the warm-up count towards stats?",
     "a": "No. It doesn’t go into volume, sets, records, muscle load or plan completion."
    },
    {
     "t": "faq",
     "q": "And a drop set?",
     "a": "Yes. A drop set counts as a working set: it goes into volume, the number of sets, muscle load and the data for weight advice."
    },
    {
     "t": "faq",
     "q": "Does the suggestion account for a deload week?",
     "a": "No. When to deload and with which weights is your or your coach’s decision."
    },
    {
     "t": "faq",
     "q": "Why isn’t my body weight counted in pull-ups?",
     "a": "Muscle load is counted in working sets, so pull-ups and push-ups count in full. Only external weight is counted in kilograms."
    },
    {
     "t": "faq",
     "q": "Full body or split?",
     "a": "It depends on how many workouts a week you manage. More in “Full body or split”."
    },
    {
     "t": "faq",
     "q": "Will my data be lost if I clear the browser?",
     "a": "Yes, if there’s no sync and no backup. Before clearing, download a backup of the diary and save photos and videos separately."
    },
    {
     "t": "faq",
     "q": "Does the diary replace a coach or a doctor?",
     "a": "No. With illness, injury or during pregnancy, check with a doctor first."
    }
   ],
   "cat": "faq"
  },
  "25": {
   "n": 25,
   "title": "How to choose a weight for a new exercise",
   "sub": "Where to start when there are no entries yet",
   "alt": "a staircase of three trial sets, the third labelled “working weight”.",
   "short": "start light, add a little at a time and keep reps in reserve.",
   "related": [
    5,
    6,
    15
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "The first time, the goal isn’t a record but finding a weight you can do all the planned reps with, cleanly and with some in reserve."
    },
    {
     "t": "ol",
     "v": [
      "Start with an empty bar, light dumbbells or the lightest setting on the machine and do 8–10 easy reps. This is a warm-up and a technique check.",
      "Add a little and do one more trial set.",
      "You’ve found your working weight when 2–3 reps are left in reserve by the end of the plan and technique doesn’t change by the last rep.",
      "If the reps feel too easy, add weight in the next set. If you can’t reach the bottom of the planned range, go lighter."
     ]
    },
    {
     "t": "p",
     "v": "It’s fine if the first workout turns out easy. Within one or two workouts the weight settles, and with reps in reserve there’s less risk of losing technique."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "There’s no weight suggestion for a new exercise: the diary says “First time — log it as it goes”. If the same exercise was done in other conditions, for example on another machine, the diary shows that entry for reference only and doesn’t carry the weight over. Mark trial sets as warm-ups in the “⋯” menu so they don’t go into your stats. If the weight is set in the coach’s program, the diary fills it in."
    }
   ],
   "cat": "recovery"
  },
  "26": {
   "n": 26,
   "title": "Rest between sets",
   "sub": "How long to rest so the next set goes well",
   "alt": "three timers: 1 min, 1.5 min and 3 min, with the type of exercise under each.",
   "short": "the heavier the set, the longer the rest.",
   "related": [
    3,
    28
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Rest gives your muscles time to recover for the next set. If you rest too little, your reps drop and you do less work than you could."
    },
    {
     "t": "p",
     "v": "Common guidelines:"
    },
    {
     "t": "cards",
     "v": [
      [
       "Heavy compound exercises",
       "(squats, presses, rows on 4–8 reps): 2–3 minutes, sometimes longer."
      ],
      [
       "Moderate weights",
       "(8–12 reps): 1.5–2 minutes."
      ],
      [
       "Isolation exercises",
       "and light sets of 12–20 reps: about a minute."
      ]
     ]
    },
    {
     "t": "p",
     "v": "A simple rule: rest until your breathing settles and the next set is ready to go as well as the previous one. If your coach set a rest time, stick to it."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "The “Rest” button at the bottom of the workout starts the timer, 90 seconds by default. The −15 and +15 buttons change the time, and “Next” ends the rest. If you changed the time, the “Remember” button saves it for this exercise. Automatic start after a working set is switched on in your profile or in “Workout settings”; after a warm-up the timer doesn’t start on its own."
    }
   ],
   "cat": "recovery"
  },
  "27": {
   "n": 27,
   "title": "How many sets per muscle per week",
   "sub": "How to tell whether the load is enough",
   "alt": "a body outline with muscles shaded by the number of sets that week.",
   "short": "about 10 working sets per muscle per week, spread over 2 days.",
   "related": [
    23,
    22,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "For muscle growth, what matters most is how many hard working sets a muscle gets per week. Warm-ups don’t count; sets that end close to your limit do."
    },
    {
     "t": "p",
     "v": "Common guidelines:"
    },
    {
     "t": "cards",
     "v": [
      [
       "About 10 working sets a week",
       "per muscle suits most people."
      ],
      [
       "At the start",
       ", less volume is enough; you grow on 4–6 sets too."
      ],
      [
       "More than 20",
       "usually adds nothing and builds up fatigue."
      ]
     ]
    },
    {
     "t": "p",
     "v": "It’s better to spread the sets over at least two workouts a week than to do them all at once. If you increase volume, add 1–2 sets at a time rather than doubling it."
    },
    {
     "t": "p",
     "v": "Signs of too much volume: muscles are still sore by the next workout, weights stall or drop, sleep gets worse."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "“Progress → Muscles” shows working sets per muscle for the week starting on Monday. The exercise’s main muscle gets a full set, the other muscles get half. Warm-ups don’t count, drop sets count as working sets. The “What to catch up on” block shows which muscles haven’t been loaded for a while."
    }
   ],
   "cat": "recovery"
  },
  "28": {
   "n": 28,
   "title": "How to warm up before a workout",
   "sub": "10 minutes that make working sets better",
   "alt": "a staircase of weights: the bar, 20, 30 and the working 40 kg.",
   "short": "warm up first, then climb to your working weight in steps.",
   "related": [
    5,
    25
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "A warm-up gets your muscles and joints ready and lets you rehearse technique before heavy weights. It has two parts."
    },
    {
     "t": "ol",
     "v": [
      "**General warm-up, 5–7 minutes.** Light cardio: treadmill, bike, elliptical. Then joint movements: shoulder and hip circles, bends, bodyweight squats.",
      "**Warm-up sets** in the first exercise for each big muscle group. For example, if your working weight is 40 kg for 8 reps: the bar for 10 reps, 20 kg for 6–8, 30 kg for 3–4, then the working sets."
     ]
    },
    {
     "t": "p",
     "v": "Warm-up sets are easy and never to failure: their job is to prepare you, not to tire you. The heavier the working weight, the more warm-up steps. For the following exercises on the same muscles, one light set is usually enough."
    },
    {
     "t": "p",
     "v": "Long static stretching is better left for the end of the workout or a separate day."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Mark the set as a warm-up in the set’s “⋯” menu. Warm-ups don’t go into volume, the number of sets, records, muscle load, plan completion or the data for weight advice."
    }
   ],
   "cat": "recovery"
  },
  "29": {
   "n": 29,
   "title": "How to read a coach’s program",
   "sub": "What the numbers and notes in a plan mean",
   "alt": "a program line “Bench press 3×8–12, RIR 2” with labels for each part.",
   "short": "sets × reps, range, reserve — and a question to your coach if it’s unclear.",
   "related": [
    7,
    12,
    16,
    15
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Programs are written in shorthand. Here’s what an entry usually means:"
    },
    {
     "t": "cards",
     "v": [
      [
       "3×10",
       "3 sets of 10 reps."
      ],
      [
       "3×8–12",
       "3 sets of 8 to 12 reps each. This is a range for double progression: first bring the reps up to the top, then add weight."
      ],
      [
       "4×12, 10, 8, 6",
       "a pyramid: fewer reps with each set, and usually more weight."
      ],
      [
       "Superset",
       "two exercises back to back with no rest between them, rest after the pair."
      ],
      [
       "To failure",
       "a set after which one more clean rep won’t happen."
      ],
      [
       "RIR 2 or RPE 8",
       "end the set with about 2 reps in reserve."
      ],
      [
       "Rest 90 s",
       "the pause between sets."
      ],
      [
       "Week 1–8",
       "the program changes by week; that’s periodisation."
      ]
     ]
    },
    {
     "t": "p",
     "v": "If something in the plan is unclear, ask your coach rather than guess: it decides what weight to use."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "A program is uploaded in “Workouts → Programs” with “Upload program”: as a file, a photo or text. The diary recognises days, exercises, sets and reps, including ranges like 3×8–12, pyramids and the “superset” note. Before saving, check how it understood each line and fix any mistakes."
    }
   ],
   "cat": "recovery"
  },
  "30": {
   "n": 30,
   "title": "Machines or free weights",
   "sub": "What to choose and why their numbers differ",
   "alt": "two chart rows: “Barbell bench press” and “Machine chest press”, without a shared scale.",
   "short": "choose what’s comfortable and safe, and compare only with the same equipment.",
   "related": [
    4,
    22
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Both work. What matters to your muscles is how hard the set is, not what it was done on."
    },
    {
     "t": "cards",
     "v": [
      [
       "Free weights",
       "(barbell, dumbbells, kettlebells): more muscles work to keep balance, and the movement is closer to everyday life. They need more attention to technique."
      ],
      [
       "Machines:",
       "the path is fixed, it’s easier to start, and easier to take a set close to your limit without a spotter. Handy for targeting one muscle."
      ]
     ]
    },
    {
     "t": "p",
     "v": "For many people a good option is to combine them: compound lifts with free weights and finishing work on machines."
    },
    {
     "t": "p",
     "v": "Machine weight and barbell weight can’t be compared directly. 50 kg on a leg press and 50 kg in a squat are different loads, and even two similar machines in different gyms can give different resistance."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Barbell, dumbbells and each machine are separate rows in “Strength”, with no percentages between them. Machines are tied to a gym, so the same machine in another gym also counts as different conditions. Weight advice uses only entries in the same conditions."
    }
   ],
   "cat": "recovery"
  },
  "31": {
   "n": 31,
   "title": "Bodyweight and resistance bands",
   "sub": "How to grow without a barbell",
   "alt": "a staircase of push-ups: from a bench, from the floor, with feet raised.",
   "short": "without weight, reps, time and the difficulty of the variation grow.",
   "related": [
    20,
    4
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "You can progress without added weight too. Instead of kilograms, something else changes:"
    },
    {
     "t": "ol",
     "v": [
      "**More reps** in the same sets.",
      "**A harder variation:** push-ups from a bench → from the floor → with feet raised; squats → lunges → Bulgarian split squats.",
      "**Less assistance:** a lighter band for pull-ups, less counterweight on the assisted pull-up machine.",
      "**Longer holds** in planks and other static exercises.",
      "**Slower lowering** and a pause at the bottom."
     ]
    },
    {
     "t": "p",
     "v": "When you get past 15–20 reps, it’s better to move to a harder variation than to keep adding reps."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "In bodyweight exercises the diary compares reps; in holds, time. On the assisted pull-up machine, less assistance counts as progress. You can save your bands in “My resistance bands”; a different band means different conditions, so entries with it go into a separate row. Pull-ups and push-ups count in full towards muscle load; body weight isn’t added to kilograms."
    }
   ],
   "cat": "recovery"
  },
  "32": {
   "n": 32,
   "title": "Strength and cardio in one week",
   "sub": "How to combine the gym, running and swimming",
   "alt": "a weekly calendar: strength, running and swimming on different days, hard days marked.",
   "short": "spread hard sessions across days; easy cardio barely interferes.",
   "related": [
    23,
    34
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Strength training and cardio complement each other well. Problems start when hard cardio and heavy strength work land on the same day or follow each other."
    },
    {
     "t": "cards",
     "v": [
      [
       "Separate the hard sessions.",
       "Interval runs and heavy squats are better on different days."
      ],
      [
       "If on the same day,",
       "do first whatever matters more right now. A few hours between sessions helps."
      ],
      [
       "Legs after running.",
       "After a long run, a leg strength session usually feels harder; that’s normal."
      ],
      [
       "Easy cardio",
       "(easy walking, cycling, easy-paced swimming) barely interferes with strength work and helps recovery."
      ],
      [
       "Watch the total.",
       "When you add cardio, total load goes up, so sleep and food matter even more."
      ]
     ]
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Running, swimming, cycling and other sports are logged via “Log workout”. After the session, rate how hard it was from 1 to 10 (RPE). The workout load is calculated as minutes × RPE and shown in “Progress → Overview” together with strength."
    }
   ],
   "cat": "recovery"
  },
  "33": {
   "n": 33,
   "title": "Protein and nutrition for strength",
   "sub": "What muscles need to grow after training",
   "alt": "a plate divided into protein, vegetables and a side.",
   "short": "protein every day and enough food — without them strength grows more slowly.",
   "related": [
    34,
    19
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "Training tells your muscles to grow, and they’re built from what you eat. Three things matter most:"
    },
    {
     "t": "cards",
     "v": [
      [
       "Enough protein every day.",
       "It’s handy to split it over 3–4 meals: meat, fish, eggs, cottage cheese, legumes, tofu."
      ],
      [
       "Enough energy.",
       "With a large calorie deficit, strength grows more slowly and workouts feel harder."
      ],
      [
       "Food before and after training.",
       "Not necessarily right after the gym, but it’s better not to train after many hours without food and to eat within a few hours afterwards."
      ]
     ]
    },
    {
     "t": "p",
     "v": "Water matters too: dehydration lowers performance."
    },
    {
     "t": "p",
     "v": "If you have kidney disease, diabetes or other diagnoses, or if eating is hard or makes you anxious, it’s worth discussing your targets with a doctor or a dietitian."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Calorie and protein targets are calculated in “Nutrition” from the questionnaire: from body weight and goal. Protein is about 1.8 g per kilogram of body weight, or about 2 g with a weight-loss goal. You can change your goal in “Profile”. The nutrition “Diary” shows how much protein you’ve had today."
    }
   ],
   "cat": "recovery"
  },
  "34": {
   "n": 34,
   "title": "Sleep and recovery",
   "sub": "Why strength grows between workouts",
   "alt": "a strength curve that dips after a workout and rises above its previous level after rest.",
   "short": "you grow not in the gym but while you recover.",
   "related": [
    18,
    19,
    33
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "During a workout your muscles get tired, and they get stronger while you rest. If recovery falls short, fatigue builds up and weights stop growing."
    },
    {
     "t": "p",
     "v": "What helps:"
    },
    {
     "t": "ol",
     "v": [
      "**7–9 hours of sleep**, at roughly the same time.",
      "**At least a day of rest** between hard workouts for the same muscles.",
      "**Enough food and water.**",
      "**Light movement** on rest days: a walk, easy swimming, stretching.",
      "**Less stress** where possible: it drains energy too."
     ]
    },
    {
     "t": "p",
     "v": "Signs you’re not resting enough: poor sleep, muscles still sore by the next workout, no energy or motivation, weights dropping. Then you can make a workout lighter or take a deload week."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "On the “Today” screen you can rate your wellbeing: mood, sleep, energy, muscles and stress. “Progress → Recovery” shows the history for 28 days and your workout days, and after a week of ratings, summaries appear. A match by date shows a link but doesn’t explain the cause of changes."
    }
   ],
   "cat": "recovery"
  },
  "35": {
   "n": 35,
   "title": "Training and the menstrual cycle",
   "sub": "How to notice what changes on different days of the cycle",
   "alt": "a cycle wheel with four phases and wellbeing ratings by day.",
   "short": "listen to yourself on every day of the cycle and look at progress over months.",
   "related": [
    34,
    22
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "If you have a menstrual cycle, your wellbeing and energy may change across its phases. It’s different for everyone: some people notice no difference, others find certain days harder."
    },
    {
     "t": "cards",
     "v": [
      [
       "Go by how you feel.",
       "On a hard day you can lower the weight or the number of sets; on a good day, train as usual."
      ],
      [
       "Notice your own rhythm.",
       "After a few cycles of ratings you’ll see whether you have a pattern."
      ],
      [
       "Judge progress over a long stretch.",
       "One hard week doesn’t cancel months of growth."
      ]
     ]
    },
    {
     "t": "p",
     "v": "Severe pain, very heavy bleeding, cycle changes or dizziness are a reason to see a doctor, not to push through a workout."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "In “Profile → Cycle” you can mark the start of your last period, and each day your wellbeing, symptoms and discharge; after you mark it, “Saved” appears. The “Today” screen shows the cycle day and a training tip that takes the phase and your wellbeing into account. “Hide” removes it from the main screen, and you can bring it back with the “Show cycle day” checkbox in “Profile → Cycle”. “Progress → Recovery” has a “Strength by cycle phase” block. Cycle data is stored encrypted; the forecast is a guide, not a medical conclusion."
    }
   ],
   "cat": "recovery"
  },
  "36": {
   "n": 36,
   "title": "Honest logging",
   "sub": "Why it’s worth logging bad workouts too",
   "alt": "two log lines: “10, 10, 10” crossed out, next to it the honest “10, 8, 7”.",
   "short": "log it as it was — then the suggestions will be accurate.",
   "related": [
    6,
    9,
    14
   ],
   "doctor": "This is general information, not medical advice. If something hurts or you have a health condition, talk to a doctor or a coach.",
   "blocks": [
    {
     "t": "p",
     "v": "A diary is only as useful as its entries are accurate. If you log only the good days, progress looks better than it is, and weight advice suggests too much."
    },
    {
     "t": "p",
     "v": "Log these as they were:"
    },
    {
     "t": "cards",
     "v": [
      [
       "The reps you did",
       ", not the ones planned. 7 instead of 10 is a result too."
      ],
      [
       "The real weight",
       "and conditions: that machine, that number of dumbbells, that exercise variation."
      ],
      [
       "Warm-ups",
       "separately, as warm-ups."
      ],
      [
       "Short and easy workouts.",
       "They show what a normal week looks like."
      ],
      [
       "Missed workouts.",
       "A missed workout isn’t a failure, it’s information."
      ]
     ]
    },
    {
     "t": "p",
     "v": "A bad day in the diary doesn’t spoil your progress. It helps you see what’s getting in the way: sleep, stress, breaks, weight going up too fast."
    },
    {
     "t": "h",
     "v": "In the diary"
    },
    {
     "t": "diary",
     "v": "Weight advice looks at what’s logged. If there are fewer reps than planned, it doesn’t raise the weight. If you log more than you did, it will suggest a weight that’s too heavy. You can fix a mistake in a past entry in the “Log”."
    }
   ],
   "cat": "recovery"
  },
  "37": {
   "n": 37,
   "title": "Running, swimming and other sports",
   "sub": "How to log a workout outside the gym",
   "alt": "a run form: three segments with distance and time, the calculated pace and a 1–10 effort scale.",
   "short": "choose the sport, fill in segments or rounds and rate the effort.",
   "related": [
    32,
    9
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "Mark your sports in “Profile”: each has its own experience, frequency, coach and goal.",
      "Tap “Log workout” and choose the sport. Strength opens the usual workout; other sports open a form with the right fields.",
      "**Running, cycling, skiing:** segments — distance and time. Pace is calculated automatically.",
      "**Pool:** pool length, stroke and segments. Pace is per 100 m.",
      "**Martial arts:** number of rounds, their length and rest. **Yoga and stretching:** poses and how long you hold each.",
      "Rate how hard it was from 1 to 10 (RPE). The workout load is calculated from this rating and the duration: minutes × RPE."
     ]
    },
    {
     "t": "p",
     "v": "Results by sport are in “Progress → Overview”: choose the sport. Results for strength exercises are in “Progress → Strength”."
    }
   ],
   "cat": "use"
  },
  "38": {
   "n": 38,
   "title": "Nutrition",
   "sub": "Foods, barcodes, recipes and the daily target",
   "alt": "a food card: name, a grams field and four numbers — calories, protein, fat, carbs.",
   "short": "find a food or scan its barcode, enter the grams — the rest is calculated.",
   "related": [
    33,
    2
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "Open “Nutrition” and tap “Add food”. You can also start from the “Today” screen: “Quick log” → “Food”.",
      "Find a food by name or scan its barcode with the camera.",
      "Enter the grams: calories, protein, fat and carbs are calculated automatically.",
      "Water can be logged in “Nutrition” too, or via “Quick log” → “Water”.",
      "Take a look at “Recipes”. The “Fits what’s left” filter shows dishes that fit into today’s remaining calories."
     ]
    },
    {
     "t": "p",
     "v": "Your calorie and protein targets are calculated from the questionnaire. You can change your goal in “Profile”."
    }
   ],
   "cat": "use"
  },
  "39": {
   "n": 39,
   "title": "If something isn’t working",
   "sub": "What to check and how to report a problem safely",
   "alt": "a screenshot with blurred personal data and a four-point checklist: screen, actions, result, device.",
   "short": "describe the screen, actions and result, but never send keys or backups.",
   "related": [
    10,
    2
   ],
   "doctor": "",
   "blocks": [
    {
     "t": "ol",
     "v": [
      "You don’t need to sign in to keep a diary on one device. Entries are saved in this browser straight away.",
      "Sync between devices is set up in “Profile → Data and sync → Sync settings”. Enter your access key only there.",
      "If something behaves oddly, check it in the test profile first: tap the profile name in the header and choose “Test profile”. It doesn’t change your main diary.",
      "In a problem report, name the screen, describe what you did and what happened. Mention the browser and the device."
     ]
    },
    {
     "t": "p",
     "v": "Before sending a screenshot, hide personal data and the page address. Never send keys, passwords or backups."
    }
   ],
   "cat": "use"
  }
 }
};
