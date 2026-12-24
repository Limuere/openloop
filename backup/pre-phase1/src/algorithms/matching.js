export function rankProperties(properties, criteria = {}) {
  return properties
    .map(property => {
      let score = 0;
      const locationTerms = [criteria.city, criteria.community]
        .filter(Boolean)
        .map(value => value.toLowerCase());

      locationTerms.forEach(term => {
        if (property.city?.toLowerCase().includes(term)) score += 30;
        if (property.community?.toLowerCase().includes(term)) score += 15;
      });

      if (criteria.type && property.type === criteria.type) score += 25;

      const price = Number(property.price);
      const min = Number(criteria.minPrice);
      const max = Number(criteria.maxPrice);
      if (!Number.isNaN(price) && (!Number.isNaN(min) ? price >= min : true) && (!Number.isNaN(max) ? price <= max : true)) score += 20;

      const requestedRooms = Number(criteria.minRooms);
      const availableRooms = Number(property.availableRooms ?? property.bedrooms);
      if (Number.isFinite(requestedRooms) && requestedRooms > 0) {
        score += Number.isFinite(availableRooms) && availableRooms >= requestedRooms ? 10 : -15;
      }

      const searchableText = [property.type, property.city, property.community, property.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const preferenceTerms = String(criteria.preferences || "")
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(term => term.length > 2);
      preferenceTerms.forEach(term => {
        if (searchableText.includes(term)) score += 5;
      });

      ["water", "electricity", "wifi", "student", "parking"].forEach(field => {
        if (criteria[field] === "yes" && property[field]) score += 4;
        if (criteria[field] === "no" && !property[field]) score += 2;
      });

      if (property.status === "Active") score += 10;
      return { ...property, matchScore: Math.max(0, Math.min(score, 100)) };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}
