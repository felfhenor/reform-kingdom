export type HasDescription = {
  description: string;
};

// Hidden from catalogs and random pools until Fel falls, and never counted by Remembrance.
export type HasPostFel = {
  postFel?: boolean;
};
