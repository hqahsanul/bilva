export type BilvaSearchOverlayCms = {
  placeholder?: string;
  suggestionsTitle?: string;
  categoriesTitle?: string;
  previewTitle?: string;
  viewProductLabel?: string;
  viewAllLabel?: string;
  suggestions?: string[];
  categories?: { label: string; href: string }[];
  previewProducts?: {
    id: string;
    label: string;
    href: string;
    image: string;
    alt: string;
  }[];
};
