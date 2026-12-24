export interface Question {
  ask: string;
  answer: string;
}

/** Only what the app does today. A part that is added brings its own questions. */
export const HELP: { about: string; questions: Question[]; signedIn?: boolean }[] = [
  {
    about: "Every day",
    questions: [
      { ask: "How do I add a stool?", answer: "Tap its type, 1 to 7. It is saved at once with the time of that moment, and you can add the details then or later. Tapped by mistake? Cancel takes it away again." },
      { ask: "How do I change the time?", answer: "Tap the time beside Type and turn the wheels. A time that hasn’t come yet isn’t saved." },
      { ask: "What if it was more than one type?", answer: "Tap each of them. Tap one again to take it off." },
      { ask: "How do I change or delete one?", answer: "Tap it in the week. The pencil changes it, the bin deletes it." },
      { ask: "How do I fill in an earlier day?", answer: "Tap that day in the week. Swipe for earlier weeks, or tap the date at the top for the calendar. The new stool gets the time it is now, so change it if it was another." },
      { ask: "When does a day end?", answer: "At 3 in the morning. Something at 1 at night still belongs to the evening before." },
    ],
  },
  {
    about: "What you see",
    questions: [
      { ask: "What do the colours of the types mean?", answer: "1 and 2 are hard, 3 to 5 are usual, 6 and 7 are loose." },
      { ask: "What are the pink days in the calendar?", answer: "Days of your period. They can’t be added here yet." },
    ],
  },
  {
    about: "Make it yours",
    questions: [
      { ask: "How do I change what a stool asks for?", answer: "Tap the sliders on the Stool card. Switch a section off to hide it, or drag it by the two lines. Short sections can stand side by side." },
      { ask: "Can I add my own words?", answer: "Yes, to Symptoms, Characteristics, Paper and Cleaned with. Tap the sliders on the Stool card, then the section, then the plus." },
      { ask: "Is there a quicker way to move or hide a choice?", answer: "While you fill in a stool, hold a box for a moment. Then drag it, or tap its cross to hide it. Done ends it." },
      { ask: "Do I lose anything by hiding it?", answer: "No. Stools that have it keep it, and you can switch it on again." },
    ],
  },
  {
    about: "Saving",
    questions: [
      { ask: "Do I need a connection?", answer: "No. What you add is saved on this phone and sent by itself when you’re online again. Until then, Day says how much isn’t sent yet." },
      { ask: "What does “needs your answer” mean?", answer: "A change couldn’t be sent by itself, for example because you changed the same stool on two devices. Tap it to see it and choose. Nothing is replaced before you do." },
    ],
  },
  {
    about: "Your account",
    signedIn: true,
    questions: [
      { ask: "How do I keep a copy of my records?", answer: "In Settings, tap Save a copy, then Save the file. It holds everything in your account, also what Lauva doesn’t show yet. Anyone who opens the file can read it." },
      { ask: "What happens when I sign out?", answer: "Your records stay in your account. What wasn’t sent yet stays on this phone and is sent when you sign in again." },
      { ask: "How do I change my password?", answer: "Sign out, then tap Forgot password? and follow the link in the email." },
    ],
  },
];
