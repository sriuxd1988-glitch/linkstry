/**
 * Fictional identities for testing forms, databases and designs. Names and cities are real-sounding,
 * but every combination is random: emails use the reserved example.* domains and US/UK phone numbers
 * come from ranges set aside for fiction, so nothing reaches a real person.
 */

export type Country = 'us' | 'uk' | 'ca' | 'au' | 'in' | 'de' | 'fr' | 'es';
export type Gender = 'any' | 'female' | 'male';

interface Locale {
  name: string;
  female: string[];
  male: string[];
  last: string[];
  streets: string[];
  /** City, region, postcode pattern (# = digit, A = letter) */
  cities: [string, string, string][];
  address: (no: number, street: string) => string;
  phone: (rand: Rand) => string;
}

type Rand = (maxExclusive: number) => number;

const digits = (rand: Rand, n: number) => Array.from({ length: n }, () => rand(10)).join('');
const fill = (pattern: string, rand: Rand) => pattern.replace(/#/g, () => String(rand(10))).replace(/A/g, () => 'ABCDEFGHJKLMNPRSTUVWXY'[rand(22)]);

export const LOCALES: Record<Country, Locale> = {
  us: {
    name: 'United States',
    female: ['Emma', 'Olivia', 'Ava', 'Sophia', 'Mia', 'Harper', 'Evelyn', 'Abigail', 'Emily', 'Ella', 'Grace', 'Chloe', 'Madison', 'Aria', 'Zoe', 'Nora', 'Lily', 'Hannah'],
    male: ['Liam', 'Noah', 'James', 'Benjamin', 'Lucas', 'Henry', 'Alexander', 'Daniel', 'Michael', 'Ethan', 'Jacob', 'Logan', 'Jackson', 'Owen', 'Wyatt', 'Carter', 'Ryan', 'Nathan'],
    last: ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Lee', 'Walker', 'Hall', 'Young'],
    streets: ['Maple Street', 'Oak Avenue', 'Pine Road', 'Cedar Lane', 'Elm Street', 'Washington Avenue', 'Lake Drive', 'Hillcrest Road', 'Park Place', 'Sunset Boulevard', 'River Road', 'Highland Avenue'],
    cities: [['Springfield', 'IL', '627##'], ['Austin', 'TX', '787##'], ['Denver', 'CO', '802##'], ['Portland', 'OR', '972##'], ['Columbus', 'OH', '432##'], ['Raleigh', 'NC', '276##'], ['Phoenix', 'AZ', '850##'], ['Madison', 'WI', '537##'], ['Boise', 'ID', '837##'], ['Richmond', 'VA', '232##']],
    address: (no, street) => `${no} ${street}`,
    // 555-0100 to 555-0199 is reserved for fictional use in North America
    phone: (rand) => `(${200 + rand(800)}) 555-01${digits(rand, 2)}`,
  },
  uk: {
    name: 'United Kingdom',
    female: ['Olivia', 'Amelia', 'Isla', 'Ava', 'Ivy', 'Freya', 'Lily', 'Florence', 'Mia', 'Willow', 'Rosie', 'Sophie', 'Poppy', 'Evie', 'Grace', 'Alice'],
    male: ['Oliver', 'George', 'Arthur', 'Noah', 'Muhammad', 'Leo', 'Harry', 'Oscar', 'Archie', 'Henry', 'Jack', 'Theo', 'Charlie', 'Freddie', 'Thomas', 'William'],
    last: ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Patel', 'Wright', 'Robinson', 'Evans', 'Thompson', 'Walker', 'White', 'Hughes', 'Green', 'Wood'],
    streets: ['High Street', 'Station Road', 'Church Lane', 'Victoria Road', 'Mill Lane', 'Park Avenue', 'The Crescent', 'Queens Road', 'Manor Way', 'Kings Close'],
    cities: [['Manchester', 'Greater Manchester', 'M# #AA'], ['Leeds', 'West Yorkshire', 'LS# #AA'], ['Bristol', 'Bristol', 'BS# #AA'], ['Norwich', 'Norfolk', 'NR# #AA'], ['York', 'North Yorkshire', 'YO# #AA'], ['Bath', 'Somerset', 'BA# #AA'], ['Cardiff', 'Wales', 'CF## #AA'], ['Edinburgh', 'Scotland', 'EH# #AA']],
    address: (no, street) => `${no} ${street}`,
    // 07700 900000-900999 is reserved by Ofcom for drama and fiction
    phone: (rand) => `07700 900${digits(rand, 3)}`,
  },
  ca: {
    name: 'Canada',
    female: ['Olivia', 'Emma', 'Charlotte', 'Amelia', 'Sophie', 'Chloé', 'Léa', 'Ava', 'Maya', 'Florence', 'Alice', 'Rose'],
    male: ['Liam', 'Noah', 'William', 'Thomas', 'Benjamin', 'Lucas', 'Jacob', 'Logan', 'Félix', 'Nathan', 'Samuel', 'Owen'],
    last: ['Smith', 'Tremblay', 'Martin', 'Roy', 'Wilson', 'MacDonald', 'Gagnon', 'Johnson', 'Taylor', 'Côté', 'Campbell', 'Anderson', 'Leblanc', 'Lee'],
    streets: ['Main Street', 'King Street', 'Queen Street', 'Maple Avenue', 'Church Street', 'Rue Principale', 'Victoria Avenue', 'Lakeshore Road', 'Park Street'],
    cities: [['Toronto', 'ON', 'M#A #A#'], ['Vancouver', 'BC', 'V#A #A#'], ['Montréal', 'QC', 'H#A #A#'], ['Calgary', 'AB', 'T#A #A#'], ['Ottawa', 'ON', 'K#A #A#'], ['Halifax', 'NS', 'B#A #A#'], ['Winnipeg', 'MB', 'R#A #A#']],
    address: (no, street) => `${no} ${street}`,
    phone: (rand) => `(${200 + rand(800)}) 555-01${digits(rand, 2)}`,
  },
  au: {
    name: 'Australia',
    female: ['Charlotte', 'Amelia', 'Isla', 'Olivia', 'Mia', 'Ava', 'Grace', 'Matilda', 'Zoe', 'Harper', 'Ruby', 'Evie'],
    male: ['Oliver', 'Noah', 'Jack', 'William', 'Leo', 'Henry', 'Charlie', 'Thomas', 'Lucas', 'Hudson', 'Archie', 'Max'],
    last: ['Smith', 'Jones', 'Williams', 'Brown', 'Wilson', 'Taylor', 'Johnson', 'White', 'Martin', 'Anderson', 'Thompson', 'Nguyen', 'Thomas', 'Walker'],
    streets: ['George Street', 'Beach Road', 'Ocean Parade', 'Bay Street', 'Station Street', 'Wattle Avenue', 'Gum Tree Lane', 'Banksia Drive', 'Railway Parade'],
    cities: [['Sydney', 'NSW', '2###'], ['Melbourne', 'VIC', '3###'], ['Brisbane', 'QLD', '4###'], ['Perth', 'WA', '6###'], ['Adelaide', 'SA', '5###'], ['Hobart', 'TAS', '7###'], ['Canberra', 'ACT', '26##']],
    address: (no, street) => `${no} ${street}`,
    phone: (rand) => `04${digits(rand, 2)} ${digits(rand, 3)} ${digits(rand, 3)}`,
  },
  in: {
    name: 'India',
    female: ['Aadhya', 'Ananya', 'Diya', 'Saanvi', 'Ira', 'Myra', 'Kavya', 'Priya', 'Riya', 'Sneha', 'Lakshmi', 'Meera', 'Pooja', 'Divya'],
    male: ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Rohan', 'Sai', 'Krishna', 'Ishaan', 'Rahul', 'Vikram', 'Karthik', 'Siddharth', 'Ravi', 'Amit'],
    last: ['Sharma', 'Patel', 'Reddy', 'Kumar', 'Singh', 'Iyer', 'Nair', 'Gupta', 'Rao', 'Mehta', 'Das', 'Joshi', 'Menon', 'Chopra', 'Desai', 'Pillai'],
    streets: ['MG Road', 'Gandhi Nagar', 'Nehru Street', 'Station Road', 'Lake View Road', 'Temple Street', 'Park Street', 'Church Road', 'Anna Salai', 'Ring Road'],
    cities: [['Bengaluru', 'Karnataka', '560###'], ['Hyderabad', 'Telangana', '500###'], ['Chennai', 'Tamil Nadu', '600###'], ['Mumbai', 'Maharashtra', '400###'], ['Pune', 'Maharashtra', '411###'], ['Kochi', 'Kerala', '682###'], ['Jaipur', 'Rajasthan', '302###'], ['Kolkata', 'West Bengal', '700###']],
    address: (no, street) => `${no}, ${street}`,
    phone: (rand) => `+91 9${digits(rand, 4)} ${digits(rand, 5)}`,
  },
  de: {
    name: 'Germany',
    female: ['Emilia', 'Hannah', 'Emma', 'Sophia', 'Mia', 'Lina', 'Mila', 'Ella', 'Clara', 'Lea', 'Marie', 'Anna'],
    male: ['Noah', 'Matteo', 'Elias', 'Luca', 'Finn', 'Leon', 'Paul', 'Felix', 'Jonas', 'Ben', 'Lukas', 'Maximilian'],
    last: ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf'],
    streets: ['Hauptstraße', 'Schulstraße', 'Gartenstraße', 'Bahnhofstraße', 'Dorfstraße', 'Bergstraße', 'Lindenstraße', 'Kirchweg', 'Am Markt', 'Waldweg'],
    cities: [['Berlin', 'Berlin', '10###'], ['Hamburg', 'Hamburg', '20###'], ['München', 'Bayern', '80###'], ['Köln', 'Nordrhein-Westfalen', '50###'], ['Leipzig', 'Sachsen', '04###'], ['Freiburg', 'Baden-Württemberg', '79###'], ['Bremen', 'Bremen', '28###']],
    address: (no, street) => `${street} ${no}`,
    phone: (rand) => `+49 15${digits(rand, 1)} ${digits(rand, 7)}`,
  },
  fr: {
    name: 'France',
    female: ['Louise', 'Ambre', 'Alba', 'Jade', 'Emma', 'Rose', 'Alice', 'Romy', 'Anna', 'Léna', 'Chloé', 'Inès'],
    male: ['Gabriel', 'Raphaël', 'Léo', 'Louis', 'Maël', 'Noah', 'Jules', 'Arthur', 'Adam', 'Lucas', 'Hugo', 'Paul'],
    last: ['Martin', 'Bernard', 'Dubois', 'Thomas', 'Robert', 'Richard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Lefebvre', 'Michel'],
    streets: ['rue de la Paix', 'avenue Victor Hugo', 'rue du Moulin', 'boulevard Pasteur', 'rue de l’Église', 'place de la République', 'rue des Écoles', 'chemin des Vignes'],
    cities: [['Paris', 'Île-de-France', '750##'], ['Lyon', 'Auvergne-Rhône-Alpes', '6900#'], ['Marseille', 'Provence-Alpes-Côte d’Azur', '130##'], ['Bordeaux', 'Nouvelle-Aquitaine', '330##'], ['Lille', 'Hauts-de-France', '590##'], ['Nantes', 'Pays de la Loire', '440##'], ['Toulouse', 'Occitanie', '310##']],
    address: (no, street) => `${no} ${street}`,
    phone: (rand) => `06 ${digits(rand, 2)} ${digits(rand, 2)} ${digits(rand, 2)} ${digits(rand, 2)}`,
  },
  es: {
    name: 'Spain',
    female: ['Lucía', 'Sofía', 'Martina', 'María', 'Julia', 'Paula', 'Valeria', 'Emma', 'Daniela', 'Carmen', 'Alba', 'Elena'],
    male: ['Hugo', 'Martín', 'Lucas', 'Mateo', 'Leo', 'Daniel', 'Alejandro', 'Pablo', 'Manuel', 'Álvaro', 'Javier', 'Diego'],
    last: ['García', 'Rodríguez', 'González', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz'],
    streets: ['Calle Mayor', 'Calle Real', 'Avenida de la Constitución', 'Plaza de España', 'Calle del Sol', 'Paseo de la Castellana', 'Calle Nueva', 'Calle de la Luna'],
    cities: [['Madrid', 'Comunidad de Madrid', '28###'], ['Barcelona', 'Cataluña', '08###'], ['Valencia', 'Comunidad Valenciana', '46###'], ['Sevilla', 'Andalucía', '41###'], ['Bilbao', 'País Vasco', '48###'], ['Málaga', 'Andalucía', '29###'], ['Zaragoza', 'Aragón', '50###']],
    address: (no, street) => `${street}, ${no}`,
    phone: (rand) => `+34 6${digits(rand, 2)} ${digits(rand, 3)} ${digits(rand, 3)}`,
  },
};

const JOBS = ['Software Developer', 'Teacher', 'Nurse', 'Accountant', 'Graphic Designer', 'Marketing Manager', 'Electrician', 'Pharmacist', 'Architect', 'Data Analyst', 'Chef', 'Civil Engineer', 'Sales Representative', 'Physiotherapist', 'Librarian', 'Project Manager', 'Photographer', 'Dentist', 'Mechanic', 'Journalist'];
const DOMAINS = ['example.com', 'example.org', 'example.net'];

export interface Identity {
  name: string;
  firstName: string;
  lastName: string;
  gender: 'Female' | 'Male';
  birthday: string;
  age: number;
  email: string;
  username: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  postcode: string;
  country: string;
  occupation: string;
}

const ascii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').toLowerCase().replace(/[^a-z]/g, '');

/** Builds one identity; `rand(n)` must return an integer from 0 to n-1 */
export function makeIdentity(country: Country, gender: Gender, ages: [number, number], rand: Rand, today = new Date()): Identity {
  const L = LOCALES[country];
  const pick = <T>(list: T[]) => list[rand(list.length)];
  const g = gender === 'any' ? (rand(2) ? 'female' : 'male') : gender;
  const firstName = pick(g === 'female' ? L.female : L.male);
  const lastName = pick(L.last);
  const age = ages[0] + rand(ages[1] - ages[0] + 1);
  // A birthday that makes the person exactly `age` today
  const dayOfYear = rand(365);
  const birth = new Date(Date.UTC(today.getUTCFullYear() - age - 1, today.getUTCMonth(), today.getUTCDate() + 1 + dayOfYear));
  const [city, region, postcode] = pick(L.cities);
  const sep = pick(['.', '_', '']);
  const handle = `${ascii(firstName)}${sep}${ascii(lastName)}${rand(3) ? rand(90) + 10 : ''}`;
  return {
    name: `${firstName} ${lastName}`,
    firstName,
    lastName,
    gender: g === 'female' ? 'Female' : 'Male',
    birthday: birth.toISOString().slice(0, 10),
    age,
    email: `${handle}@${pick(DOMAINS)}`,
    username: `${ascii(firstName).slice(0, 6)}${ascii(lastName).slice(0, 4)}${rand(900) + 100}`,
    phone: L.phone(rand),
    address: L.address(1 + rand(rand(4) ? 120 : 980), pick(L.streets)),
    city,
    region,
    postcode: fill(postcode, rand),
    country: L.name,
    occupation: pick(JOBS),
  };
}

export const IDENTITY_FIELDS: [keyof Identity, string][] = [
  ['name', 'Name'],
  ['gender', 'Gender'],
  ['birthday', 'Date of birth'],
  ['age', 'Age'],
  ['email', 'Email'],
  ['username', 'Username'],
  ['phone', 'Phone'],
  ['address', 'Street address'],
  ['city', 'City'],
  ['region', 'State / region'],
  ['postcode', 'Postcode'],
  ['country', 'Country'],
  ['occupation', 'Occupation'],
];

export function identitiesToCsv(list: Identity[]) {
  const cols = IDENTITY_FIELDS.map(([k]) => k);
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [cols.join(','), ...list.map((p) => cols.map((c) => esc(p[c])).join(','))].join('\n');
}
