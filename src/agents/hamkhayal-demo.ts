import type { Links, Taste } from "@/db";

export type DemoClassmate = {
  name: string;
  program: string;
  semester: number;
  bio: string;
  taste: Taste;
  links: Links;
  /** If set, this classmate sends the user a connection request with this note. */
  requestNote?: string;
};

const SP = "https://open.spotify.com/";
const LB = "https://letterboxd.com/";
const GR = "https://www.goodreads.com/";
const ST = "https://www.strava.com/";
const IG = "https://instagram.com/";

/** Sample classmates so matching can be shown on a fresh install. Clearly marked "sample" in the UI. */
export const DEMO: DemoClassmate[] = [
  {
    name: "Ayesha Khan", program: "BS Computer Science", semester: 5,
    bio: "Runs the F-9 park loop on Sundays. Will talk about A24 films for hours.",
    taste: { music: ["Radiohead", "Arctic Monkeys", "Hasan Raheem", "Mitski", "indie rock"], films: ["Past Lives", "Aftersun", "Everything Everywhere All at Once", "Joyland", "Lady Bird"], books: ["Norwegian Wood", "The Midnight Library", "Pachinko"], sports: ["Running (3 times a week)", "Badminton (once a week)"], hobbies: ["photography", "journaling"] },
    links: { letterboxd: LB, spotify: SP, instagram: IG },
    requestNote: "Saw we both love Past Lives. Coffee after the PDC lecture?",
  },
  {
    name: "Hamza Siddiqui", program: "BS Software Engineering", semester: 5,
    bio: "Cricket on weekends, lo-fi while coding, always up for chai at the cafeteria.",
    taste: { music: ["Atif Aslam", "Ali Sethi", "Talha Anjum", "Young Stunners", "lo-fi"], films: ["Interstellar", "The Dark Knight", "Oppenheimer", "Inception"], books: ["Atomic Habits", "The Psychology of Money"], sports: ["Cricket (on weekends)", "Football (twice a week)"], hobbies: ["gaming", "chess"] },
    links: { spotify: SP, instagram: IG },
  },
  {
    name: "Zainab Malik", program: "BS Artificial Intelligence", semester: 7,
    bio: "Reading my way through Murakami. Cycling when the weather allows.",
    taste: { music: ["Radiohead", "Mitski", "Phoebe Bridgers", "Kaavish", "indie rock"], films: ["Past Lives", "Lady Bird", "Aftersun", "Perfect Days"], books: ["Norwegian Wood", "Kafka on the Shore", "Pachinko", "The Kite Runner"], sports: ["Cycling (on weekends)", "Running (twice a week)"], hobbies: ["film photography", "journaling", "photography"] },
    links: { letterboxd: LB, goodreads: GR, strava: ST },
    requestNote: "Fellow AI student and Murakami reader. Want to swap book recs?",
  },
  {
    name: "Usman Tariq", program: "BS Cyber Security", semester: 7,
    bio: "CTFs, gym at 6am, and too many anime episodes.",
    taste: { music: ["The Weeknd", "Kendrick Lamar", "Travis Scott", "hip hop"], films: ["Dune: Part Two", "Spider-Man: Across the Spider-Verse", "Oppenheimer", "Fight Club"], books: ["Dune", "Can't Hurt Me"], sports: ["Gym (5 times a week)", "Football (once a week)"], hobbies: ["anime", "ctf", "gaming"] },
    links: { instagram: IG },
  },
  {
    name: "Mahnoor Ali", program: "BS Computer Science", semester: 5,
    bio: "Coke Studio on repeat. Looking for people to go hiking at Trail 5.",
    taste: { music: ["Ali Sethi", "Hasan Raheem", "Abdul Hannan", "Coke Studio", "Arooj Aftab"], films: ["Joyland", "Past Lives", "La La Land", "The Holdovers"], books: ["The Alchemist", "Pachinko", "Peer-e-Kamil"], sports: ["Hiking (on weekends)", "Badminton (twice a week)"], hobbies: ["painting", "baking"] },
    links: { spotify: SP, letterboxd: LB },
  },
  {
    name: "Bilal Ahmed", program: "BS Data Science", semester: 3,
    bio: "Formula 1 and football. Strava says I ran 400 km this year.",
    taste: { music: ["Coldplay", "Arctic Monkeys", "Imagine Dragons", "The Weeknd"], films: ["Rush", "Ford v Ferrari", "Interstellar", "Whiplash"], books: ["Shoe Dog", "Atomic Habits"], sports: ["Running (3 times a week)", "Football (on weekends)"], hobbies: ["formula 1", "gaming", "podcasts"] },
    links: { strava: ST, instagram: IG },
  },
  {
    name: "Fatima Noor", program: "BS Software Engineering", semester: 7,
    bio: "Debate society, classic literature, and very strong opinions about biryani.",
    taste: { music: ["Nusrat Fateh Ali Khan", "Abida Parveen", "qawwali", "Lana Del Rey"], films: ["Pride & Prejudice", "Little Women", "Lady Bird"], books: ["Pride and Prejudice", "Anna Karenina", "The Secret History", "Raja Gidh"], sports: ["Table tennis (once a week)"], hobbies: ["debating", "calligraphy", "journaling"] },
    links: { goodreads: GR, instagram: IG },
  },
  {
    name: "Ali Raza", program: "BS Computer Science", semester: 5,
    bio: "Guitarist in a band nobody has heard of yet. Indie everything.",
    taste: { music: ["Radiohead", "Arctic Monkeys", "Mitski", "Kaavish", "Strings", "indie rock"], films: ["Whiplash", "Aftersun", "Inside Llewyn Davis", "La La Land"], books: ["Norwegian Wood", "Just Kids"], sports: ["Running (twice a week)", "Swimming (once a week)"], hobbies: ["guitar", "photography"] },
    links: { spotify: SP, letterboxd: LB },
  },
  {
    name: "Hira Shahid", program: "BS Artificial Intelligence", semester: 7,
    bio: "FYP on Urdu speech recognition. Powerlifting keeps me sane.",
    taste: { music: ["Taylor Swift", "Arijit Singh", "Atif Aslam", "Olivia Rodrigo"], films: ["Interstellar", "Her", "Ex Machina", "Inception"], books: ["Atomic Habits", "Sapiens", "The Silent Patient"], sports: ["Powerlifting (on weekends)", "Gym (3 times a week)"], hobbies: ["machine learning", "baking", "podcasts"] },
    links: { spotify: SP, strava: ST, instagram: IG },
    requestNote: "Saw you're in BSAI too. Need a gym buddy for the weekend lifts?",
  },
  {
    name: "Saad Qureshi", program: "BS Artificial Intelligence", semester: 7,
    bio: "Kaggle grinder, cricket captain for the department team.",
    taste: { music: ["Young Stunners", "Talha Anjum", "AP Dhillon", "Drake"], films: ["The Dark Knight", "Joker", "Shawshank Redemption", "Oppenheimer"], books: ["The Psychology of Money", "Rich Dad Poor Dad", "Atomic Habits"], sports: ["Cricket (twice a week)", "Gym (3 times a week)"], hobbies: ["kaggle", "gaming", "chess"] },
    links: { instagram: IG },
  },
  {
    name: "Areeba Javed", program: "BS Computer Science", semester: 3,
    bio: "K-dramas, sketchbooks and the occasional 5K.",
    taste: { music: ["BTS", "NewJeans", "Taylor Swift", "Billie Eilish"], films: ["Parasite", "Spirited Away", "Your Name", "Little Women"], books: ["The Midnight Library", "It Ends with Us", "Harry Potter and the Philosopher's Stone"], sports: ["Running (once a week)", "Yoga (3 times a week)"], hobbies: ["sketching", "k-dramas", "journaling"] },
    links: { letterboxd: LB, goodreads: GR },
  },
  {
    name: "Taimoor Hassan", program: "BS Cyber Security", semester: 5,
    bio: "Bug bounties by night, football by evening.",
    taste: { music: ["Eminem", "Linkin Park", "Imagine Dragons", "Talha Anjum"], films: ["Mr. Robot", "The Social Network", "Fight Club", "Inception"], books: ["Ghost in the Wires", "1984"], sports: ["Football (3 times a week)", "Gym (twice a week)"], hobbies: ["ctf", "gaming", "linux ricing"] },
    links: { instagram: IG },
  },
  {
    name: "Laiba Farooq", program: "BS Software Engineering", semester: 3,
    bio: "Swimmer, plant parent, and Humsafar rewatcher.",
    taste: { music: ["Arijit Singh", "Atif Aslam", "Hasan Raheem", "Coke Studio"], films: ["Humsafar", "Zindagi Gulzar Hai", "Joyland", "3 Idiots"], books: ["Peer-e-Kamil", "The Alchemist", "Jannat Kay Pattay"], sports: ["Swimming (twice a week)", "Badminton (on weekends)"], hobbies: ["gardening", "baking"] },
    links: { spotify: SP, instagram: IG },
  },
  {
    name: "Muhammad Umer", program: "BS Data Science", semester: 7,
    bio: "Dashboards by day, trail runs on Margalla weekends.",
    taste: { music: ["Coldplay", "Strings", "Noori", "Junoon"], films: ["Interstellar", "The Martian", "Moneyball", "The Big Short"], books: ["Sapiens", "Thinking, Fast and Slow", "The Psychology of Money"], sports: ["Running (3 times a week)", "Hiking (on weekends)"], hobbies: ["data viz", "podcasts", "chess"] },
    links: { strava: ST, goodreads: GR },
  },
  {
    name: "Sana Iqbal", program: "BS Artificial Intelligence", semester: 5,
    bio: "Prompt engineering nerd. Yoga every morning, chai every evening.",
    taste: { music: ["Lana Del Rey", "Arooj Aftab", "Mitski", "Frank Ocean"], films: ["Her", "Past Lives", "Eternal Sunshine of the Spotless Mind", "Aftersun"], books: ["Klara and the Sun", "Norwegian Wood", "The Midnight Library"], sports: ["Yoga (every day)", "Walking (every day)"], hobbies: ["writing", "photography", "journaling"] },
    links: { spotify: SP, letterboxd: LB, goodreads: GR },
  },
  {
    name: "Abdullah Khan", program: "BS Computer Science", semester: 7,
    bio: "Competitive programmer. Calisthenics in the park after class.",
    taste: { music: ["The Weeknd", "Drake", "Young Stunners", "Kendrick Lamar"], films: ["The Social Network", "Whiplash", "The Dark Knight", "Dune: Part Two"], books: ["Can't Hurt Me", "Atomic Habits", "Deep Work"], sports: ["Calisthenics (5 times a week)", "Running (twice a week)"], hobbies: ["competitive programming", "chess"] },
    links: { instagram: IG },
  },
  {
    name: "Rida Zafar", program: "BS Software Engineering", semester: 5,
    bio: "Bookstagram account with more followers than me in real life.",
    taste: { music: ["Taylor Swift", "Hozier", "Phoebe Bridgers", "Lorde"], films: ["Little Women", "Pride & Prejudice", "Dead Poets Society", "Lady Bird"], books: ["The Secret History", "A Little Life", "Pachinko", "Normal People"], sports: ["Walking (every day)", "Badminton (once a week)"], hobbies: ["reading", "bookstagram", "journaling"] },
    links: { goodreads: GR, instagram: IG, letterboxd: LB },
  },
  {
    name: "Hassan Mirza", program: "BS Cyber Security", semester: 3,
    bio: "Boxing three times a week. Rap verses in the notes app.",
    taste: { music: ["Talha Anjum", "Young Stunners", "Faris Shafi", "hip hop"], films: ["Creed", "Rocky", "Joker", "Whiplash"], books: ["Can't Hurt Me", "The 48 Laws of Power"], sports: ["Boxing (3 times a week)", "Running (twice a week)"], hobbies: ["rap", "gaming"] },
    links: { spotify: SP, instagram: IG },
  },
  {
    name: "Maryam Aslam", program: "BS Artificial Intelligence", semester: 3,
    bio: "Robotics club, astronomy nights, and too much Studio Ghibli.",
    taste: { music: ["Joe Hisaishi", "Coldplay", "Arctic Monkeys", "lo-fi"], films: ["Spirited Away", "Interstellar", "Howl's Moving Castle", "Arrival"], books: ["Project Hail Mary", "The Martian", "Cosmos"], sports: ["Cycling (twice a week)", "Badminton (on weekends)"], hobbies: ["astronomy", "robotics", "sketching"] },
    links: { letterboxd: LB, goodreads: GR },
  },
  {
    name: "Faizan Sheikh", program: "BS Computer Science", semester: 5,
    bio: "Gym rat, finance bro in training, cricket on Fridays.",
    taste: { music: ["AP Dhillon", "Sidhu Moose Wala", "Atif Aslam", "Drake"], films: ["The Wolf of Wall Street", "The Big Short", "Joker", "Oppenheimer"], books: ["Rich Dad Poor Dad", "The Psychology of Money", "Atomic Habits"], sports: ["Gym (5 times a week)", "Cricket (once a week)"], hobbies: ["investing", "podcasts"] },
    links: { instagram: IG },
  },
  {
    name: "Noor ul Ain", program: "BS Data Science", semester: 5,
    bio: "Urdu poetry, Faiz on the bookshelf, tennis on Saturdays.",
    taste: { music: ["Nusrat Fateh Ali Khan", "Ali Sethi", "Abida Parveen", "Arooj Aftab"], films: ["Joyland", "Bol", "Khuda Kay Liye", "Past Lives"], books: ["Raja Gidh", "Aangan", "Udas Naslain", "Peer-e-Kamil"], sports: ["Tennis (on weekends)", "Yoga (twice a week)"], hobbies: ["urdu poetry", "calligraphy"] },
    links: { goodreads: GR, spotify: SP },
  },
  {
    name: "Owais Rafiq", program: "BS Software Engineering", semester: 7,
    bio: "Open source maintainer, mechanical keyboards, long-distance cycling.",
    taste: { music: ["Daft Punk", "Tame Impala", "Radiohead", "lo-fi"], films: ["The Social Network", "Blade Runner 2049", "Arrival", "Interstellar"], books: ["The Pragmatic Programmer", "Clean Code", "Project Hail Mary"], sports: ["Cycling (3 times a week)", "Hiking (now and then)"], hobbies: ["open source", "mechanical keyboards"] },
    links: { strava: ST, letterboxd: LB },
  },
  {
    name: "Iqra Nadeem", program: "BS Computer Science", semester: 3,
    bio: "Basketball captain and the loudest person at every match.",
    taste: { music: ["Billie Eilish", "Olivia Rodrigo", "The Weeknd", "Hasan Raheem"], films: ["Spider-Man: Across the Spider-Verse", "Barbie", "La La Land", "Inception"], books: ["Harry Potter and the Philosopher's Stone", "The Hunger Games", "Atomic Habits"], sports: ["Basketball (3 times a week)", "Running (once a week)"], hobbies: ["gaming", "baking"] },
    links: { instagram: IG, spotify: SP },
  },
  {
    name: "Zeeshan Haider", program: "BS Artificial Intelligence", semester: 7,
    bio: "Squash at the sports complex, LLM papers on the commute.",
    taste: { music: ["Coldplay", "Strings", "Atif Aslam", "Arctic Monkeys"], films: ["Ex Machina", "Her", "Interstellar", "The Imitation Game"], books: ["Superintelligence", "Sapiens", "Atomic Habits"], sports: ["Squash (twice a week)", "Gym (3 times a week)"], hobbies: ["machine learning", "chess", "podcasts"] },
    links: { instagram: IG, goodreads: GR },
  },
];
