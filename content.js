// All the words you may want to change live here.
export const MOODS = [
  null,
  { name: 'Rough', color: '#4B4F91', ink: '#FFFFFF' },
  { name: 'Low',   color: '#86A6D1', ink: '#171C36' },
  { name: 'Okay',  color: '#AFCBD0', ink: '#171C36' },
  { name: 'Good',  color: '#F6CB74', ink: '#171C36' },
  { name: 'Great', color: '#FF9F70', ink: '#171C36' },
];

export const FEELINGS = [
  'Calm', 'Content', 'Grateful', 'Hopeful', 'Proud', 'Excited', 'Motivated', 'Loved',
  'Tired', 'Flat', 'Restless', 'Anxious', 'Stressed', 'Overwhelmed', 'Frustrated', 'Angry', 'Sad', 'Lonely',
];

export const ABOUT = ['Work', 'Friends', 'Family', 'Relationship', 'Health', 'Exercise', 'Sleep', 'Money', 'Home', 'Study', 'Time alone', 'Weather'];

export const PROMPTS = {
  morning: [
    'What would make today feel worthwhile?',
    'What are you carrying over from yesterday?',
    'What are you looking forward to, even slightly?',
    'What is the one thing that matters most today?',
  ],
  day: [
    'What has your attention right now?',
    'What has gone better than expected so far?',
    'What do you need for the rest of the day?',
    'What are you putting off, and why?',
  ],
  evening: [
    'What part of today would you keep?',
    'What took more out of you than it should have?',
    'Who or what made today easier?',
    'What can you put down before you sleep?',
    'What did today teach you about yourself?',
  ],
};

// "low" lines appear after a Rough or Low check-in, "any" lines otherwise.
export const LINES = {
  low: [
    'I can take this one hour at a time.',
    'I have got through hard days before.',
    'I am allowed to do less today.',
    'I can ask someone for help.',
    'I do not have to solve everything tonight.',
  ],
  any: [
    'I notice the good parts while they are happening.',
    'I can be proud of small progress.',
    'I choose where my attention goes.',
    'I can be kind to myself and still aim high.',
    'I am building a life that feels like mine.',
    'I do not need to rush to be on track.',
    'I show up, and that counts.',
  ],
};
