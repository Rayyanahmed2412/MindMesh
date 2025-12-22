export interface Match {
  id: string;
  name: string;
  avatar: string;
  bio: string;
  matchScore: number;
  skillsToTeach: Array<{ skill: string; proficiency: string }>;
  skillsToLearn: Array<{ skill: string; currentLevel: string }>;
  languages: string[];
  timezone: string;
  availability: string[];
  rating: number;
  matchBasis: string[];
}

export const mockMatches: Match[] = [
  {
    id: "1",
    name: "Sarah Chen",
    avatar: "SC",
    bio: "Product designer with 8 years of experience. Love teaching design thinking and learning new technical skills.",
    matchScore: 95,
    skillsToTeach: [
      { skill: "Graphic Design", proficiency: "Expert" },
      { skill: "Figma", proficiency: "Expert" },
      { skill: "Photography", proficiency: "Advanced" },
    ],
    skillsToLearn: [
      { skill: "Python", currentLevel: "Beginner" },
      { skill: "Data Analysis", currentLevel: "Beginner" },
    ],
    languages: ["English", "Mandarin"],
    timezone: "PST (UTC-8)",
    availability: ["Weekday Evenings", "Weekends"],
    rating: 4.9,
    matchBasis: ["Python teaching", "Graphic Design learning", "timezone compatibility"],
  },
  {
    id: "2",
    name: "Marcus Johnson",
    avatar: "MJ",
    bio: "Professional musician and guitar instructor. Currently expanding into web development to build music education platforms.",
    matchScore: 92,
    skillsToTeach: [
      { skill: "Guitar", proficiency: "Expert" },
      { skill: "Music Theory", proficiency: "Advanced" },
      { skill: "Audio Production", proficiency: "Advanced" },
    ],
    skillsToLearn: [
      { skill: "Web Development", currentLevel: "Beginner" },
      { skill: "UI Design", currentLevel: "Some Knowledge" },
    ],
    languages: ["English", "Spanish"],
    timezone: "EST (UTC-5)",
    availability: ["Weekday Afternoons", "Weekday Evenings"],
    rating: 4.7,
    matchBasis: ["Web Development teaching", "Music Theory learning", "similar availability"],
  },
  {
    id: "3",
    name: "Priya Sharma",
    avatar: "PS",
    bio: "Data scientist passionate about making data accessible. Looking to improve my communication and marketing skills.",
    matchScore: 88,
    skillsToTeach: [
      { skill: "Data Science", proficiency: "Expert" },
      { skill: "Python", proficiency: "Expert" },
      { skill: "SQL", proficiency: "Advanced" },
    ],
    skillsToLearn: [
      { skill: "Digital Marketing", currentLevel: "Beginner" },
      { skill: "Content Writing", currentLevel: "Beginner" },
    ],
    languages: ["English", "Hindi", "Tamil"],
    timezone: "IST (UTC+5:30)",
    availability: ["Weekday Mornings", "Weekday Evenings"],
    rating: 4.8,
    matchBasis: ["Python teaching", "similar learning goals", "multilingual"],
  },
  {
    id: "4",
    name: "Elena Rodriguez",
    avatar: "ER",
    bio: "Language teacher and cultural exchange enthusiast. Teaching Spanish while learning programming to create educational apps.",
    matchScore: 90,
    skillsToTeach: [
      { skill: "Spanish Language", proficiency: "Expert" },
      { skill: "Public Speaking", proficiency: "Advanced" },
      { skill: "Writing", proficiency: "Advanced" },
    ],
    skillsToLearn: [
      { skill: "JavaScript", currentLevel: "Beginner" },
      { skill: "Mobile App Development", currentLevel: "Beginner" },
    ],
    languages: ["Spanish", "English", "Portuguese"],
    timezone: "CET (UTC+1)",
    availability: ["Weekday Afternoons", "Weekends"],
    rating: 4.9,
    matchBasis: ["JavaScript teaching", "Writing learning", "language exchange"],
  },
  {
    id: "5",
    name: "James Anderson",
    avatar: "JA",
    bio: "Marketing strategist transitioning to product management. Eager to learn design and technical skills from creative professionals.",
    matchScore: 86,
    skillsToTeach: [
      { skill: "Digital Marketing", proficiency: "Expert" },
      { skill: "SEO", proficiency: "Advanced" },
      { skill: "Content Strategy", proficiency: "Advanced" },
    ],
    skillsToLearn: [
      { skill: "UI/UX Design", currentLevel: "Beginner" },
      { skill: "Product Management", currentLevel: "Some Knowledge" },
    ],
    languages: ["English"],
    timezone: "GMT (UTC+0)",
    availability: ["Weekday Evenings", "Weekends"],
    rating: 4.6,
    matchBasis: ["Digital Marketing teaching", "Design learning", "evening availability"],
  },
];

export const mockMessages = [
  {
    id: "1",
    sender: "Sarah Chen",
    avatar: "SC",
    content: "Hey! Excited to learn Python from you. I've never coded before, so I'll need to start with the basics.",
    timestamp: "2 days ago",
    isUser: false,
  },
  {
    id: "2",
    sender: "You",
    avatar: "YO",
    content: "Great! I'm looking forward to learning Graphic Design too. I think we'll make a great learning pair. Should we start with Python fundamentals?",
    timestamp: "2 days ago",
    isUser: true,
  },
  {
    id: "3",
    sender: "Sarah Chen",
    avatar: "SC",
    content: "Perfect! I can show you Figma and design principles in exchange. I've prepared some beginner-friendly design exercises.",
    timestamp: "2 days ago",
    isUser: false,
  },
  {
    id: "4",
    sender: "You",
    avatar: "YO",
    content: "That sounds amazing! When works for you? I'm free on weekday evenings and most weekends.",
    timestamp: "Yesterday",
    isUser: true,
  },
  {
    id: "5",
    sender: "Sarah Chen",
    avatar: "SC",
    content: "How about tomorrow at 3 PM EST? We can do Python for the first 45 minutes, then switch to design. I'll send you a Zoom link.",
    timestamp: "Yesterday",
    isUser: false,
  },
  {
    id: "6",
    sender: "You",
    avatar: "YO",
    content: "Sounds perfect! I'll prepare some Python examples. Can't wait to see your design process!",
    timestamp: "Yesterday",
    isUser: true,
  },
  {
    id: "7",
    sender: "Sarah Chen",
    avatar: "SC",
    content: "Here's the Zoom link: zoom.us/j/example123. See you tomorrow! 🎨💻",
    timestamp: "Yesterday",
    isUser: false,
  },
];
