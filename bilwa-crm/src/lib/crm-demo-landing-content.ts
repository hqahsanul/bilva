import type { LandingSection } from "@/lib/crm-api";

/** Static landing / site-content sections for CRM demo mode. */
export const DEMO_LANDING_SECTIONS: LandingSection[] = [
  {
    "id": "ls_global_nav_0",
    "pageKey": "global",
    "sectionKey": "nav",
    "type": "nav",
    "label": "Navbar",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "brandLabel": "SRI BILVA",
      "brandHref": "/",
      "primaryLinks": [
        {
          "label": "Gold",
          "href": "/gold-silver/gold-coins-and-bars"
        },
        {
          "label": "Silver",
          "href": "/gold-silver/silver-coins-and-bars"
        },
        {
          "label": "Rudraksh",
          "href": "/rudraksh"
        },
        {
          "label": "Gemstones",
          "href": "/gemstones"
        },
        {
          "label": "Gifting",
          "href": "/gifting"
        }
      ]
    }
  },
  {
    "id": "ls_global_footer_1",
    "pageKey": "global",
    "sectionKey": "footer",
    "type": "footer",
    "label": "Footer",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "preCta": {
        "eyebrow": "THE NEXT CHAPTER IS YOURS",
        "headline": "Find something worth keeping.",
        "subcopy": "Explore thoughtfully chosen precious pieces and meaningful gifts.",
        "primary": {
          "label": "Explore collections",
          "href": "/gold-silver/gold-coins-and-bars"
        },
        "secondary": {
          "label": "Talk to us",
          "href": "/contact"
        },
        "imageSrc": "/images/bilva/brand/hero-gold-bars.png",
        "imageAlt": "Bilva gold and silver presentation pieces"
      },
      "shopLinks": [
        {
          "label": "Gold coins & bars",
          "href": "/gold-silver/gold-coins-and-bars"
        },
        {
          "label": "Silver coins & bars",
          "href": "/gold-silver/silver-coins-and-bars"
        },
        {
          "label": "Rudraksh",
          "href": "/rudraksh"
        },
        {
          "label": "Gemstones",
          "href": "/gemstones"
        },
        {
          "label": "Premium gifting",
          "href": "/gifting"
        },
        {
          "label": "Corporate gifting",
          "href": "/corporate-gifting"
        }
      ],
      "careLinks": [
        {
          "label": "Contact support",
          "href": "/contact"
        },
        {
          "label": "Track an order",
          "href": "/my-bilwa"
        },
        {
          "label": "Shipping & delivery",
          "href": "/policies"
        },
        {
          "label": "Returns & refunds",
          "href": "/refund"
        },
        {
          "label": "FAQs",
          "href": "/faq"
        }
      ],
      "accountLinks": [
        {
          "label": "Sign in",
          "href": "/login"
        },
        {
          "label": "My orders",
          "href": "/my-bilwa"
        },
        {
          "label": "Wishlist",
          "href": "/wishlist"
        }
      ],
      "aboutLinks": [
        {
          "label": "Our story",
          "href": "/#legacy-trust"
        },
        {
          "label": "Corporate enquiries",
          "href": "/corporate-gifting/enquiry"
        }
      ],
      "legalLinks": [
        {
          "label": "Privacy policy",
          "href": "/privacy"
        },
        {
          "label": "Terms & conditions",
          "href": "/terms"
        }
      ],
      "newsletterPrompt": "Product stories, new collections and thoughtful inspiration."
    }
  },
  {
    "id": "ls_home_hero_2",
    "pageKey": "home",
    "sectionKey": "hero",
    "type": "hero_carousel",
    "label": "Hero carousel",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "slides": [
        {
          "id": "signature-collection",
          "number": "01",
          "eyebrow": "BILVA SIGNATURE COLLECTION",
          "headlineLine1": "More than precious.",
          "headlineLine2": "Made meaningful.",
          "descriptionLine1": "Gold and silver pieces crafted for gifting,",
          "descriptionLine2": "celebrating and keeping.",
          "primaryCtaText": "Explore the collection",
          "primaryCtaHref": "/gold-silver/gold-coins-and-bars",
          "secondaryCtaText": "Our heritage",
          "secondaryCtaHref": "/#legacy-trust",
          "upNextTitle": "The art of silver",
          "imageSrc": "/images/bilva/brand/hero-gold-bars.png",
          "imageAlt": "Sri Bilva 999 fine gold bars in a velvet presentation case",
          "seriesTag": "SIGNATURE SERIES"
        },
        {
          "id": "art-of-silver",
          "number": "02",
          "eyebrow": "THE ART OF SILVER",
          "headlineLine1": "Purity sculpted in",
          "headlineLine2": "divine silver.",
          "descriptionLine1": "Master-crafted 999 pure silver pieces,",
          "descriptionLine2": "idols and keepsakes for timeless blessings.",
          "primaryCtaText": "Explore Silver",
          "primaryCtaHref": "/gold-silver/silver-coins-and-bars",
          "secondaryCtaText": "Our heritage",
          "secondaryCtaHref": "/#legacy-trust",
          "upNextTitle": "Gifts with meaning",
          "imageSrc": "/images/bilva/brand/hero-silver-bars.png",
          "imageAlt": "Sri Bilva silver bars nestled in a forest-green presentation case",
          "seriesTag": "SILVER EDIT"
        },
        {
          "id": "joy-of-giving",
          "number": "03",
          "eyebrow": "THE JOY OF GIVING",
          "headlineLine1": "A precious gift that",
          "headlineLine2": "holds its meaning.",
          "descriptionLine1": "Thoughtfully boxed coins, bars and rudraksh,",
          "descriptionLine2": "crafted for life's celebrated milestones.",
          "primaryCtaText": "Explore Gifting",
          "primaryCtaHref": "/gifting",
          "secondaryCtaText": "Our heritage",
          "secondaryCtaHref": "/#legacy-trust",
          "upNextTitle": "Signature collection",
          "imageSrc": "/images/bilva/brand/hero-rudraksh-gift.png",
          "imageAlt": "Sri Bilva gift set with gold bar and rudraksha bracelet",
          "seriesTag": "GIFTING COLLECTION"
        }
      ]
    }
  },
  {
    "id": "ls_home_metal_rates_3",
    "pageKey": "home",
    "sectionKey": "metal-rates",
    "type": "metal_rates",
    "label": "Metal rates",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "eyebrow": "TODAY'S RATES",
      "title": "Live metal rates",
      "disclaimer": "Indicative rates for reference. Final pricing confirmed at checkout.",
      "goldLabel": "24K Gold",
      "goldRate": "₹12,450/g",
      "silverLabel": "999 Silver",
      "silverRate": "₹148/g",
      "ctaLabel": "Begin with a smaller piece",
      "ctaHref": "/gold-silver/gold-coins-and-bars?weight=1–10 g"
    }
  },
  {
    "id": "ls_home_collections_4",
    "pageKey": "home",
    "sectionKey": "collections",
    "type": "collection_tiles",
    "label": "Explore collections",
    "sortOrder": 2,
    "enabled": true,
    "payload": {
      "eyebrow": "CURATED WITH INTENTION",
      "title": "Explore our collections",
      "subtitle": "Precious metals, meaningful treasures, exceptional gifts.",
      "viewAllLabel": "View all collections",
      "viewAllHref": "/gold-silver/gold-coins-and-bars",
      "tiles": [
        {
          "id": "gold-coins-and-bars",
          "title": "Gold coins & bars",
          "href": "/gold-silver/gold-coins-and-bars",
          "image": "/images/bilva/brand/category-gold-silver.png",
          "alt": "Sri Bilva gold coin and silver bar",
          "desktopCol": "lg:col-start-1 lg:col-end-2",
          "desktopRow": "lg:row-start-1 lg:row-end-3",
          "titleSize": "text-[22px] sm:text-[26px] lg:text-[28px]"
        },
        {
          "id": "silver-coins-and-bars",
          "title": "Silver coins & bars",
          "href": "/gold-silver/silver-coins-and-bars",
          "image": "/images/bilva/brand/hero-silver-bars.png",
          "alt": "Sri Bilva silver bars",
          "desktopCol": "lg:col-start-2 lg:col-end-4",
          "desktopRow": "lg:row-start-1 lg:row-end-2",
          "titleSize": "text-[18px] sm:text-[21px] lg:text-[23px]"
        },
        {
          "id": "rudraksh",
          "title": "Rudraksh",
          "href": "/rudraksh",
          "image": "/images/bilva/brand/category-rudraksh.png",
          "alt": "Rudraksha bead",
          "desktopCol": "lg:col-start-4 lg:col-end-5",
          "desktopRow": "lg:row-start-1 lg:row-end-2",
          "titleSize": "text-[18px] sm:text-[21px] lg:text-[23px]"
        },
        {
          "id": "gemstones",
          "title": "Gemstones",
          "href": "/gemstones",
          "image": "/images/bilva/brand/category-gemstones.png",
          "alt": "Gemstones",
          "desktopCol": "lg:col-start-2 lg:col-end-3",
          "desktopRow": "lg:row-start-2 lg:row-end-3",
          "titleSize": "text-[18px] sm:text-[21px] lg:text-[22px]"
        },
        {
          "id": "premium-gifting",
          "title": "Premium gifting",
          "href": "/gifting",
          "image": "/images/bilva/brand/category-gifting.png",
          "alt": "Gift box",
          "desktopCol": "lg:col-start-3 lg:col-end-5",
          "desktopRow": "lg:row-start-2 lg:row-end-4",
          "titleSize": "text-[20px] sm:text-[24px] lg:text-[26px]"
        },
        {
          "id": "corporate-gifting",
          "title": "Corporate gifting",
          "href": "/corporate-gifting",
          "image": "/images/bilva/brand/hero-gold-bars.png",
          "alt": "Corporate gift set",
          "desktopCol": "lg:col-start-1 lg:col-end-3",
          "desktopRow": "lg:row-start-3 lg:row-end-4",
          "titleSize": "text-[20px] sm:text-[24px] lg:text-[26px]"
        }
      ]
    }
  },
  {
    "id": "ls_home_best_sellers_5",
    "pageKey": "home",
    "sectionKey": "best-sellers",
    "type": "product_shelf",
    "label": "Best sellers",
    "sortOrder": 3,
    "enabled": true,
    "payload": {
      "eyebrow": "CUSTOMER FAVOURITES",
      "title": "Best Sellers",
      "subtitle": "Treasured choices from our retail collections.",
      "viewAllLabel": "View all",
      "viewAllHref": "/best-sellers",
      "productSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010",
        "BLW-GFT-001"
      ]
    }
  },
  {
    "id": "ls_home_signature_6",
    "pageKey": "home",
    "sectionKey": "signature",
    "type": "product_shelf",
    "label": "Signature collection",
    "sortOrder": 4,
    "enabled": true,
    "payload": {
      "eyebrow": "DESIGNED TO BE TREASURED",
      "title": "The Bilva Signature Collection",
      "subtitle": "Distinctive pieces for the moments that matter.",
      "viewAllLabel": "Explore all pieces",
      "viewAllHref": "/signature-collection",
      "productSkus": [
        "BLW-GC-005",
        "BLW-GB-010",
        "BLW-SB-100",
        "BLW-RD-005"
      ],
      "featuredSku": "BLW-GC-005"
    }
  },
  {
    "id": "ls_home_legacy_7",
    "pageKey": "home",
    "sectionKey": "legacy",
    "type": "legacy_story",
    "label": "Legacy / trust",
    "sortOrder": 5,
    "enabled": true,
    "payload": {
      "eyebrow": "A HERITAGE OF TRUST",
      "headline": "Crafted with care. Chosen with meaning.",
      "body": "From our retail roots to pieces made for life's milestones, Bilva holds purity, presentation and personal service at the centre.",
      "imageSrc": "/images/bilva/legacy-story-workshop.png",
      "imageAlt": "Bilva craftsmanship",
      "caption": "Workshop heritage",
      "ctaLabel": "Our story",
      "ctaHref": "/#legacy-trust",
      "stats": [
        {
          "label": "Years of retail trust",
          "value": "35+"
        },
        {
          "label": "Families served",
          "value": "10k+"
        },
        {
          "label": "Certified pieces",
          "value": "Every order"
        }
      ]
    }
  },
  {
    "id": "ls_home_small_denominations_8",
    "pageKey": "home",
    "sectionKey": "small-denominations",
    "type": "small_denominations",
    "label": "Small denominations",
    "sortOrder": 6,
    "enabled": true,
    "payload": {
      "eyebrow": "START SMALL",
      "title": "Begin with a smaller piece",
      "subtitle": "Thoughtful entry weights in gold and silver.",
      "imageSrc": "/images/bilva/small-denominations-master.webp",
      "backdropSrc": "/images/bilva/small-denominations-backdrop-master.webp",
      "ctaLabel": "Explore 1–10 g",
      "ctaHref": "/gold-silver/gold-coins-and-bars?weight=1–10 g"
    }
  },
  {
    "id": "ls_home_gifting_9",
    "pageKey": "home",
    "sectionKey": "gifting",
    "type": "occasion_tabs",
    "label": "Gifting occasions",
    "sortOrder": 7,
    "enabled": true,
    "payload": {
      "eyebrow": "GIFTS WITH MEANING",
      "title": "Gifting for every occasion",
      "exploreLabel": "Explore gifting",
      "exploreHref": "/gifting",
      "occasions": [
        {
          "id": "weddings",
          "label": "Weddings",
          "imageSrc": "/images/bilva/brand/category-gifting.png",
          "imageAlt": "Wedding gift",
          "description": "Explore meaningful keepsakes and gifts for a new beginning.",
          "ctaHref": "/gifting?occasion=wedding#collection",
          "ctaLabel": "View wedding gifts"
        },
        {
          "id": "festivals",
          "label": "Festivals",
          "imageSrc": "/images/bilva/brand/hero-rudraksh-gift.png",
          "imageAlt": "Festival gift",
          "description": "Celebrate traditions with coins and gifts made for the season.",
          "ctaHref": "/gifting?occasion=festivals#collection",
          "ctaLabel": "View festival gifts"
        },
        {
          "id": "milestones",
          "label": "Milestones",
          "imageSrc": "/images/bilva/brand/hero-gold-bars.png",
          "imageAlt": "Milestone gift",
          "description": "Mark achievements with pieces worth keeping for years to come.",
          "ctaHref": "/gifting?occasion=milestones#collection",
          "ctaLabel": "View milestone gifts"
        },
        {
          "id": "blessings",
          "label": "Blessings",
          "imageSrc": "/images/bilva/brand/category-rudraksh.png",
          "imageAlt": "Blessing gift",
          "description": "Offer blessings with thoughtfully chosen precious pieces.",
          "ctaHref": "/gifting?occasion=blessings#collection",
          "ctaLabel": "View blessing gifts"
        },
        {
          "id": "corporate",
          "label": "Corporate",
          "imageSrc": "/images/bilva/brand/category-gold-silver.png",
          "imageAlt": "Corporate gift",
          "description": "Elevate professional relationships with refined presentation sets.",
          "ctaHref": "/corporate-gifting",
          "ctaLabel": "View corporate gifts"
        }
      ]
    }
  },
  {
    "id": "ls_home_how_it_works_10",
    "pageKey": "home",
    "sectionKey": "how-it-works",
    "type": "how_it_works",
    "label": "How it works",
    "sortOrder": 8,
    "enabled": true,
    "payload": {
      "eyebrow": "SIMPLE BY DESIGN",
      "title": "How Bilva works",
      "imageSrc": "/images/bilva/brand/gold-bar-front-back.jpeg",
      "ctaLabel": "Explore products",
      "ctaHref": "/gold-silver/gold-coins-and-bars",
      "steps": [
        {
          "id": "01",
          "num": "01",
          "title": "Explore with confidence",
          "description": "Discover weight, purity and product details."
        },
        {
          "id": "02",
          "num": "02",
          "title": "Review your price",
          "description": "See the price breakdown before checkout."
        },
        {
          "id": "03",
          "num": "03",
          "title": "Place your order",
          "description": "Review your details and complete payment."
        },
        {
          "id": "04",
          "num": "04",
          "title": "Follow your purchase",
          "description": "Track order status and access documents in your account."
        }
      ],
      "trustPoints": [
        {
          "lines": [
            "Clear product",
            "specifications"
          ]
        },
        {
          "lines": [
            "Transparent",
            "checkout summary"
          ]
        },
        {
          "lines": [
            "Order updates",
            "and documents"
          ]
        }
      ]
    }
  },
  {
    "id": "ls_home_confidence_11",
    "pageKey": "home",
    "sectionKey": "confidence",
    "type": "confidence",
    "label": "Confidence details",
    "sortOrder": 9,
    "enabled": true,
    "payload": {
      "eyebrow": "The confidence to choose",
      "title": "Confidence is in the details.",
      "lede": "The information you deserve before you choose something precious.",
      "imageSrc": "/images/bilva/brand/category-gold-silver.png",
      "imageAlt": "Sri Bilva gold coin and silver bar",
      "imageTag": "See what matters before you buy",
      "details": [
        {
          "id": "know",
          "num": "01",
          "title": "Know your piece",
          "body": "Purity and weight are clearly shown for every coin, bar, gemstone or rudraksh."
        },
        {
          "id": "total",
          "num": "02",
          "title": "Understand your total",
          "body": "See a clear price breakdown before you place your order."
        },
        {
          "id": "records",
          "num": "03",
          "title": "Keep your records",
          "body": "Your order details and documents are available in your account."
        }
      ],
      "reviews": [
        {
          "quote": "The piece felt exactly as promised — elegant, genuine and beautifully presented.",
          "who": "Ananya R. · Collector"
        },
        {
          "quote": "Pricing was clear, and the experience felt dependable from enquiry to delivery.",
          "who": "Karthik M. · Family Purchase"
        },
        {
          "quote": "A meaningful gift, presented with care and backed by trust.",
          "who": "Meera S. · Gift Buyer"
        }
      ]
    }
  },
  {
    "id": "ls_gifting_chrome_12",
    "pageKey": "gifting",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Gifting list chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "eyebrow": "GIFTS WITH MEANING",
      "title": "Premium gifting",
      "subtitle": "Thoughtfully boxed coins and keepsakes for life's milestones.",
      "heroImageSrc": "/images/bilva/brand/category-gifting.png",
      "heroImageAlt": "Premium gifting"
    }
  },
  {
    "id": "ls_gifting_featured_13",
    "pageKey": "gifting",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Gifting featured products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured gifts",
      "productSkus": [
        "BLW-GFT-001",
        "BLW-GC-005",
        "BLW-GC-005",
        "BLW-GB-010"
      ]
    }
  },
  {
    "id": "ls_corporate_gifting_chrome_14",
    "pageKey": "corporate-gifting",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Corporate list chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "eyebrow": "CORPORATE",
      "title": "Corporate gifting",
      "subtitle": "Refined presentation sets for professional relationships.",
      "heroImageSrc": "/images/bilva/brand/hero-gold-bars.png",
      "heroImageAlt": "Corporate gifting"
    }
  },
  {
    "id": "ls_corporate_gifting_featured_15",
    "pageKey": "corporate-gifting",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Corporate featured products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured sets",
      "productSkus": [
        "BLW-GFT-001",
        "BLW-GC-005",
        "BLW-GC-005",
        "BLW-GB-010"
      ]
    }
  },
  {
    "id": "ls_gold_coins_and_bars_chrome_16",
    "pageKey": "gold-coins-and-bars",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Gold collection chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Gold coins & bars",
      "subtitle": "Find your piece by weight, purity and design.",
      "heroImageSrc": "/images/bilva/brand/hero-gold-bars.png"
    }
  },
  {
    "id": "ls_gold_coins_and_bars_featured_17",
    "pageKey": "gold-coins-and-bars",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Gold featured products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured gold",
      "productSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010",
        "BLW-GFT-001"
      ]
    }
  },
  {
    "id": "ls_silver_coins_and_bars_chrome_18",
    "pageKey": "silver-coins-and-bars",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Silver collection chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Silver coins & bars",
      "subtitle": "999 fine silver coins, bars and gift sets.",
      "heroImageSrc": "/images/bilva/brand/hero-silver-bars.png"
    }
  },
  {
    "id": "ls_silver_coins_and_bars_featured_19",
    "pageKey": "silver-coins-and-bars",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Silver featured products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured silver",
      "productSkus": [
        "BLW-SB-100",
        "BLW-GFT-001",
        "BLW-GC-005"
      ]
    }
  },
  {
    "id": "ls_rudraksh_chrome_20",
    "pageKey": "rudraksh",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Rudraksh chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Rudraksh",
      "subtitle": "Sacred beads chosen with care.",
      "heroImageSrc": "/images/bilva/brand/category-rudraksh.png"
    }
  },
  {
    "id": "ls_rudraksh_featured_21",
    "pageKey": "rudraksh",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Rudraksh featured",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured",
      "productSkus": [
        "BLW-RD-005",
        "BLW-GFT-001",
        "BLW-GC-005"
      ]
    }
  },
  {
    "id": "ls_gemstones_chrome_22",
    "pageKey": "gemstones",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Gemstones chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Gemstones",
      "subtitle": "Vedic gemstones with clear specifications.",
      "heroImageSrc": "/images/bilva/brand/category-gemstones.png"
    }
  },
  {
    "id": "ls_gemstones_featured_23",
    "pageKey": "gemstones",
    "sectionKey": "featured",
    "type": "product_shelf",
    "label": "Gemstones featured",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Featured",
      "productSkus": [
        "BLW-RB-032"
      ]
    }
  },
  {
    "id": "ls_signature_collection_chrome_24",
    "pageKey": "signature-collection",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Signature chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "eyebrow": "DESIGNED TO BE TREASURED",
      "title": "The Bilva Signature Collection",
      "subtitle": "Distinctive pieces for the moments that matter.",
      "heroImageSrc": "/images/bilva/signature-heritage-gold-tree-2x.webp"
    }
  },
  {
    "id": "ls_signature_collection_shelf_25",
    "pageKey": "signature-collection",
    "sectionKey": "shelf",
    "type": "product_shelf",
    "label": "Signature products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Signature pieces",
      "productSkus": [
        "BLW-GC-005",
        "BLW-GB-010",
        "BLW-SB-100",
        "BLW-RD-005"
      ]
    }
  },
  {
    "id": "ls_best_sellers_chrome_26",
    "pageKey": "best-sellers",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Best sellers chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "eyebrow": "CUSTOMER FAVOURITES",
      "title": "Best Sellers",
      "subtitle": "Treasured choices from our retail collections.",
      "heroImageSrc": "/images/bilva/bestseller-gold-coin-master.webp"
    }
  },
  {
    "id": "ls_best_sellers_shelf_27",
    "pageKey": "best-sellers",
    "sectionKey": "shelf",
    "type": "product_shelf",
    "label": "Best seller products",
    "sortOrder": 1,
    "enabled": true,
    "payload": {
      "title": "Best sellers",
      "productSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010",
        "BLW-GFT-001"
      ]
    }
  },
  {
    "id": "ls_search_chrome_28",
    "pageKey": "search",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Search chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Search",
      "subtitle": "Find something worth keeping."
    }
  },
  {
    "id": "ls_search_discover_chrome_29",
    "pageKey": "search-discover",
    "sectionKey": "chrome",
    "type": "list_page_chrome",
    "label": "Search discover chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Find something worth keeping.",
      "defaultQuery": "gold coin",
      "heroImageSrc": "/images/bilva/lakshmi-gold/hero-scene.png"
    }
  },
  {
    "id": "ls_contact_body_30",
    "pageKey": "contact",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Contact page",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Contact us",
      "subtitle": "We are here to help with product questions and orders.",
      "blocks": [
        {
          "heading": "Support",
          "body": "Reach us via the form or email support@bilwa.example."
        }
      ]
    }
  },
  {
    "id": "ls_faq_body_31",
    "pageKey": "faq",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "FAQ page",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Frequently asked questions",
      "blocks": [
        {
          "heading": "How is pricing calculated?",
          "body": "Live-rate or fixed pricing is shown clearly before checkout."
        },
        {
          "heading": "Do you provide certificates?",
          "body": "Relevant documentation is available with eligible products."
        }
      ]
    }
  },
  {
    "id": "ls_policies_body_32",
    "pageKey": "policies",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Policies",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Policies",
      "blocks": [
        {
          "heading": "Overview",
          "body": "Shipping, authenticity and pricing policies."
        }
      ]
    }
  },
  {
    "id": "ls_privacy_body_33",
    "pageKey": "privacy",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Privacy",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Privacy policy",
      "blocks": [
        {
          "heading": "Your data",
          "body": "We protect personal information used for orders and accounts."
        }
      ]
    }
  },
  {
    "id": "ls_terms_body_34",
    "pageKey": "terms",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Terms",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Terms & conditions",
      "blocks": [
        {
          "heading": "Agreement",
          "body": "By using Bilva you agree to these terms."
        }
      ]
    }
  },
  {
    "id": "ls_refund_body_35",
    "pageKey": "refund",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Refunds",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Returns & refunds",
      "blocks": [
        {
          "heading": "Policy",
          "body": "Eligible returns follow our refund guidelines."
        }
      ]
    }
  },
  {
    "id": "ls_make_it_personal_body_36",
    "pageKey": "make-it-personal",
    "sectionKey": "body",
    "type": "rich_page",
    "label": "Make it personal",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "title": "Make it personal",
      "subtitle": "Customise presentation for someone special.",
      "heroImageSrc": "/images/bilva/brand/category-gifting.png"
    }
  },
  {
    "id": "ls_pdp_lakshmi_gold_chrome_37",
    "pageKey": "pdp-lakshmi-gold",
    "sectionKey": "chrome",
    "type": "pdp_chrome",
    "label": "Lakshmi gold PDP chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "relatedTitle": "You may also like",
      "relatedSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010"
      ]
    }
  },
  {
    "id": "ls_pdp_lakshmi_silver_chrome_38",
    "pageKey": "pdp-lakshmi-silver",
    "sectionKey": "chrome",
    "type": "pdp_chrome",
    "label": "Lakshmi silver PDP chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "relatedTitle": "You may also like",
      "relatedSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010"
      ]
    }
  },
  {
    "id": "ls_pdp_five_mukhi_chrome_39",
    "pageKey": "pdp-five-mukhi",
    "sectionKey": "chrome",
    "type": "pdp_chrome",
    "label": "Five mukhi PDP chrome",
    "sortOrder": 0,
    "enabled": true,
    "payload": {
      "relatedTitle": "You may also like",
      "relatedSkus": [
        "BLW-GC-005",
        "BLW-SB-100",
        "BLW-RD-005",
        "BLW-GB-010"
      ]
    }
  },
  {
    "id": "ls_home_customer_experiences",
    "pageKey": "home",
    "sectionKey": "customer-experiences",
    "type": "testimonials",
    "label": "Customer experiences",
    "sortOrder": 10,
    "enabled": true,
    "payload": {
      "eyebrow": "WORDS WORTH KEEPING",
      "title": "Words worth keeping.",
      "subtitle": "Stories from customers who chose Bilva for life's meaningful moments.",
      "items": [
        {
          "quote": "The Lakshmi coin arrived beautifully boxed — our family keepsake for Diwali.",
          "who": "Priya N. · Bengaluru",
          "occasion": "Festival"
        },
        {
          "quote": "Corporate sets looked premium and the team handled custom engraving smoothly.",
          "who": "Arjun P. · Mumbai",
          "occasion": "Corporate"
        },
        {
          "quote": "Clear purity details and live pricing made buying gold online feel trustworthy.",
          "who": "Meera S. · Pune",
          "occasion": "Milestone"
        },
        {
          "quote": "Rudraksh selection guidance was thoughtful — not a hard sell.",
          "who": "Vikram I. · Chennai",
          "occasion": "Blessings"
        }
      ]
    }
  }
];

export const DEMO_LANDING_PAGES = [
  "best-sellers",
  "contact",
  "corporate-gifting",
  "faq",
  "gemstones",
  "gifting",
  "global",
  "gold-coins-and-bars",
  "home",
  "make-it-personal",
  "pdp-five-mukhi",
  "pdp-lakshmi-gold",
  "pdp-lakshmi-silver",
  "policies",
  "privacy",
  "refund",
  "rudraksh",
  "search",
  "search-discover",
  "signature-collection",
  "silver-coins-and-bars",
  "terms"
] as const;

export const DEMO_LANDING_TYPES = [
  "collection_tiles",
  "confidence",
  "footer",
  "hero_carousel",
  "how_it_works",
  "legacy_story",
  "list_page_chrome",
  "metal_rates",
  "nav",
  "occasion_tabs",
  "pdp_chrome",
  "product_shelf",
  "rich_page",
  "small_denominations",
  "testimonials"
] as const;
