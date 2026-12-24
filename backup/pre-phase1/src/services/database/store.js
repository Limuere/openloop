const DB_KEY = "openLoop.mvp.v1";

const seed = {
  users: [],
  services: [],
  properties: [
    {
      id: "OL-1001",
      city: "Harare",
      community: "Mount Pleasant",
      street: "Enterprise Road",
      country: "Zimbabwe",
      type: "Full house",
      price: 850,
      currency: "USD",
      water: true,
      electricity: true,
      wifi: true,
      student: false,
      parking: true,
      bedrooms: 3,
      bathrooms: 2,
      status: "Active",
      description: "A bright modern home with generous living space and secure parking.",
      image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85",
      landlord: "Makanaka N.",
      rating: 4.8,
      publishedAt: "2026-12-20"
    },
    {
      id: "OL-1002",
      city: "Cape Town",
      community: "Sea Point",
      street: "Main Road",
      country: "South Africa",
      type: "Rooms",
      price: 620,
      currency: "USD",
      water: true,
      electricity: true,
      wifi: true,
      student: true,
      parking: false,
      bedrooms: 1,
      bathrooms: 1,
      status: "Active",
      description: "Private furnished room close to transport and local amenities.",
      image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85",
      landlord: "Sarah K.",
      rating: 4.6,
      publishedAt: "2026-12-18"
    },
    {
      id: "OL-1003",
      city: "Nairobi",
      community: "Kilimani",
      street: "Dennis Pritt Road",
      country: "Kenya",
      type: "Full house",
      price: 1100,
      currency: "USD",
      water: true,
      electricity: true,
      wifi: true,
      student: false,
      parking: true,
      bedrooms: 4,
      bathrooms: 3,
      status: "Active",
      description: "Contemporary family home with landscaped garden and high-speed internet.",
      image: "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=900&q=85",
      landlord: "Daniel M.",
      rating: 4.9,
      publishedAt: "2026-12-16"
    }
  ],
  enquiries: [],
  reviews: [],
  notifications: []
};

function read() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    localStorage.setItem(DB_KEY, JSON.stringify(seed));
    return structuredClone(seed);
  }
  const db = JSON.parse(raw);
  return { ...structuredClone(seed), ...db, services: db.services || [] };
}

function write(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export const store = {
  read,
  users: {
    all: () => read().users,
    findByPhone: phone => read().users.find(user => user.phone === phone),
    create: user => {
      const db = read();
      if (db.users.some(existing => existing.phone === user.phone)) {
        throw new Error("An account already exists with this phone number.");
      }
      const record = { ...user, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      db.users.push(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const index = db.users.findIndex(user => user.id === id);
      if (index < 0) throw new Error("User not found.");
      db.users[index] = { ...db.users[index], ...patch };
      write(db);
      return db.users[index];
    },
    delete: id => {
      const db = read();
      db.users = db.users.filter(user => user.id !== id);
      write(db);
    }
  },
  properties: {
    all: () => read().properties,
    create: listing => {
      const db = read();
      const record = {
        ...listing,
        id: `OL-${Date.now().toString().slice(-8)}`,
        status: "Active",
        rating: 0,
        publishedAt: new Date().toISOString().slice(0, 10)
      };
      db.properties.unshift(record);
      write(db);
      return record;
    },
    updateStatus: (id, status) => {
      const db = read();
      const item = db.properties.find(property => property.id === id);
      if (!item) throw new Error("Listing not found.");
      item.status = status;
      write(db);
      return item;
    }
  },
  services: {
    all: () => read().services,
    create: service => {
      const db = read();
      const record = {
        ...service,
        id: crypto.randomUUID(),
        publishedAt: new Date().toISOString().slice(0, 10)
      };
      db.services.unshift(record);
      write(db);
      return record;
    }
  },
  enquiries: {
    create: enquiry => {
      const db = read();
      const record = { ...enquiry, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      db.enquiries.unshift(record);
      db.notifications.unshift({
        id: crypto.randomUUID(),
        message: `New enquiry for ${enquiry.propertyId}`,
        createdAt: record.createdAt
      });
      write(db);
      return record;
    },
    all: () => read().enquiries
  }
};
