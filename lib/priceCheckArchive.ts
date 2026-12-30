// lib/priceCheckArchive.ts: every published month of the Central Illinois
// Cannabis Price Check (/price-check), newest first. Each month is frozen from
// one menu read (lib/priceCheck.ts buildPriceCheck over getCheapestBoard), so
// the numbers on /price-check/<month> never move after they're published.
//
// Adding a month (read-only against Supabase; the service key in .env.local
// is only a fallback if the anon read times out):
//   node --env-file=.env.local --import tsx -e \
//     "import('./lib/priceCheck.ts').then(async (m) => console.log(JSON.stringify(await m.readPriceCheck('2027-01', 26), null, 2)))"
// Paste the JSON as a new const above DEC_2026 and put it first in
// PRICE_CHECKS. 26 = licensed Central IL stores listed that month
// (master_listings, project_tag='green', 12-city scope, is_active). If the
// read prints null, the menu view timed out: run it again.
import type { PriceCheckMonth } from "./priceCheck";

/** Read Saturday, December 12, 2026, 5:09 AM to 12:16 PM Central. */
const DEC_2026: PriceCheckMonth = {
  "month": "2026-12",
  "label": "December 2026",
  "readFrom": "2026-12-12T11:09:52.751752+00:00",
  "readTo": "2026-12-12T18:16:24.349672+00:00",
  "storesRead": 17,
  "storesListed": 26,
  // Dec 30, 2026: the tax rule was corrected (lib/taxRates). Numbers stay as published.
  "correction": "Correction, December 30, 2026: these totals charged sales tax and the county and city cannabis taxes on the shelf price plus the state cannabis tax. Illinois charges each tax on the shelf price only, so the totals on this page run high by about 1.5% (flower) to 4% (vape carts) of the shelf price: about 27 cents on an $18 eighth in Peoria. The prices stay as first published; January's Price Check uses the corrected math.",
  "stores": [
    {
      "slug": "beyond-hello-bloomington",
      "name": "Beyond Hello Bloomington",
      "city": "Bloomington"
    },
    {
      "slug": "cookies-bloomington",
      "name": "Cookies Dispensary Bloomington",
      "city": "Bloomington"
    },
    {
      "slug": "nuera-champaign",
      "name": "nuEra Champaign",
      "city": "Champaign"
    },
    {
      "slug": "noxx-east-peoria",
      "name": "NOXX East Peoria",
      "city": "East Peoria"
    },
    {
      "slug": "nuera-east-peoria",
      "name": "nuEra East Peoria",
      "city": "East Peoria"
    },
    {
      "slug": "beyond-hello-normal",
      "name": "Beyond Hello Normal",
      "city": "Normal"
    },
    {
      "slug": "high-haven-normal",
      "name": "High Haven Normal (The Puff Palace)",
      "city": "Normal"
    },
    {
      "slug": "nuera-pekin",
      "name": "nuEra Pekin",
      "city": "Pekin"
    },
    {
      "slug": "aroma-hill-peoria",
      "name": "Aroma Hill Peoria",
      "city": "Peoria"
    },
    {
      "slug": "trinity-on-glen",
      "name": "Trinity on Glen",
      "city": "Peoria"
    },
    {
      "slug": "trinity-on-university",
      "name": "Trinity on University",
      "city": "Peoria"
    },
    {
      "slug": "cookies-peoria-heights",
      "name": "Cookies Peoria Heights",
      "city": "Peoria Heights"
    },
    {
      "slug": "ascend-cannabis-downtown-springfield",
      "name": "Ascend Cannabis Downtown Springfield",
      "city": "Springfield"
    },
    {
      "slug": "ascend-cannabis-horizon-drive",
      "name": "Ascend Cannabis Horizon Drive",
      "city": "Springfield"
    },
    {
      "slug": "high-profile-cannabis-springfield",
      "name": "High Profile Cannabis Springfield",
      "city": "Springfield"
    },
    {
      "slug": "maribis-springfield",
      "name": "Maribis Springfield",
      "city": "Springfield"
    },
    {
      "slug": "nuera-urbana",
      "name": "nuEra Urbana",
      "city": "Urbana"
    }
  ],
  "region": {
    "city": "All Central IL",
    "cells": {
      "eighth": {
        "typical": 24.94,
        "stores": 17,
        "low": {
          "otd": 22.38,
          "store": "High Profile Cannabis Springfield",
          "slug": "high-profile-cannabis-springfield",
          "brand": "Daze Off",
          "product": "Fashion Forward"
        }
      },
      "cart_1g": {
        "typical": 40.42,
        "stores": 17,
        "low": {
          "otd": 27.17,
          "store": "Aroma Hill Peoria",
          "slug": "aroma-hill-peoria",
          "brand": "&Shine",
          "product": "Orange Chill (High CBD)"
        }
      },
      "gummies_100mg": {
        "typical": 12.28,
        "stores": 17,
        "low": {
          "otd": 9.94,
          "store": "Aroma Hill Peoria",
          "slug": "aroma-hill-peoria",
          "brand": "The Funnies",
          "product": "Purely Peachy"
        }
      }
    }
  },
  "towns": [
    {
      "city": "Peoria",
      "cells": {
        "eighth": {
          "typical": 22.77,
          "stores": 3,
          "low": {
            "otd": 22.77,
            "store": "Aroma Hill Peoria",
            "slug": "aroma-hill-peoria",
            "brand": "Graffiti",
            "product": "Black Velvet Cookies"
          }
        },
        "cart_1g": {
          "typical": 57.5,
          "stores": 3,
          "low": {
            "otd": 27.17,
            "store": "Aroma Hill Peoria",
            "slug": "aroma-hill-peoria",
            "brand": "&Shine",
            "product": "Orange Chill (High CBD)"
          }
        },
        "gummies_100mg": {
          "typical": 9.94,
          "stores": 3,
          "low": {
            "otd": 9.94,
            "store": "Aroma Hill Peoria",
            "slug": "aroma-hill-peoria",
            "brand": "The Funnies",
            "product": "Purely Peachy"
          }
        }
      }
    },
    {
      "city": "Normal",
      "cells": {
        "eighth": {
          "typical": 22.92,
          "stores": 2,
          "low": {
            "otd": 22.92,
            "store": "Beyond Hello Normal",
            "slug": "beyond-hello-normal",
            "brand": "Good Green",
            "product": "Bananaconda"
          }
        },
        "cart_1g": {
          "typical": 32.12,
          "stores": 2,
          "low": {
            "otd": 30.38,
            "store": "Beyond Hello Normal",
            "slug": "beyond-hello-normal",
            "brand": "&Shine",
            "product": "Apple Fritter"
          }
        },
        "gummies_100mg": {
          "typical": 12.085,
          "stores": 2,
          "low": {
            "otd": 11.67,
            "store": "High Haven Normal (The Puff Palace)",
            "slug": "high-haven-normal",
            "brand": "Rayne",
            "product": "Mighty Rayne RSO Macro Gummy - Blackberry Lime 100mg"
          }
        }
      }
    },
    {
      "city": "East Peoria",
      "cells": {
        "eighth": {
          "typical": 24.775,
          "stores": 2,
          "low": {
            "otd": 22.87,
            "store": "NOXX East Peoria",
            "slug": "noxx-east-peoria",
            "brand": "Daze Off",
            "product": "Daze Off Prepacks - Arc Reactor"
          }
        },
        "cart_1g": {
          "typical": 41.865,
          "stores": 2,
          "low": {
            "otd": 40.42,
            "store": "nuEra East Peoria",
            "slug": "nuera-east-peoria",
            "brand": "Joos",
            "product": "Atomic Pop"
          }
        },
        "gummies_100mg": {
          "typical": 12.75,
          "stores": 2,
          "low": {
            "otd": 11.64,
            "store": "nuEra East Peoria",
            "slug": "nuera-east-peoria",
            "brand": "The Funnies Gummies",
            "product": "Pineapple Mango Mai Tai [1pk] (100mg)"
          }
        }
      }
    },
    {
      "city": "Springfield",
      "cells": {
        "eighth": {
          "typical": 25.895000000000003,
          "stores": 4,
          "low": {
            "otd": 22.38,
            "store": "High Profile Cannabis Springfield",
            "slug": "high-profile-cannabis-springfield",
            "brand": "Daze Off",
            "product": "Fashion Forward"
          }
        },
        "cart_1g": {
          "typical": 43.81,
          "stores": 4,
          "low": {
            "otd": 34.88,
            "store": "High Profile Cannabis Springfield",
            "slug": "high-profile-cannabis-springfield",
            "brand": "High Supply",
            "product": "GMO · Vape Cart"
          }
        },
        "gummies_100mg": {
          "typical": 12.42,
          "stores": 4,
          "low": {
            "otd": 12.28,
            "store": "Ascend Cannabis Downtown Springfield",
            "slug": "ascend-cannabis-downtown-springfield",
            "brand": "Ozone",
            "product": "Sour Sativa Assorted Gummies - 10 Pack"
          }
        }
      }
    },
    {
      "city": "Urbana",
      "cells": {
        "eighth": {
          "typical": 26.57,
          "stores": 1,
          "low": {
            "otd": 26.57,
            "store": "nuEra Urbana",
            "slug": "nuera-urbana",
            "brand": "Good Green",
            "product": "Bubba Fett"
          }
        },
        "cart_1g": {
          "typical": 40.25,
          "stores": 1,
          "low": {
            "otd": 40.25,
            "store": "nuEra Urbana",
            "slug": "nuera-urbana",
            "brand": "InHouse",
            "product": "Acapulco Gold"
          }
        },
        "gummies_100mg": {
          "typical": 11.59,
          "stores": 1,
          "low": {
            "otd": 11.59,
            "store": "nuEra Urbana",
            "slug": "nuera-urbana",
            "brand": "The Funnies Gummies",
            "product": "Pineapple Mango Mai Tai [1pk] (100mg)"
          }
        }
      }
    },
    {
      "city": "Champaign",
      "cells": {
        "eighth": {
          "typical": 26.62,
          "stores": 1,
          "low": {
            "otd": 26.62,
            "store": "nuEra Champaign",
            "slug": "nuera-champaign",
            "brand": "Good Green",
            "product": "Bubba Fett"
          }
        },
        "cart_1g": {
          "typical": 40.34,
          "stores": 1,
          "low": {
            "otd": 40.34,
            "store": "nuEra Champaign",
            "slug": "nuera-champaign",
            "brand": "Interstate 420",
            "product": "Black Cherry Gelato"
          }
        },
        "gummies_100mg": {
          "typical": 11.62,
          "stores": 1,
          "low": {
            "otd": 11.62,
            "store": "nuEra Champaign",
            "slug": "nuera-champaign",
            "brand": "The Funnies Gummies",
            "product": "Pineapple Mango Mai Tai [1pk] (100mg)"
          }
        }
      }
    },
    {
      "city": "Pekin",
      "cells": {
        "eighth": {
          "typical": 26.68,
          "stores": 1,
          "low": {
            "otd": 26.68,
            "store": "nuEra Pekin",
            "slug": "nuera-pekin",
            "brand": "Good Green",
            "product": "Bananaconda"
          }
        },
        "cart_1g": {
          "typical": 40.42,
          "stores": 1,
          "low": {
            "otd": 40.42,
            "store": "nuEra Pekin",
            "slug": "nuera-pekin",
            "brand": "InHouse",
            "product": "5:1 Wild Berry"
          }
        },
        "gummies_100mg": {
          "typical": 11.64,
          "stores": 1,
          "low": {
            "otd": 11.64,
            "store": "nuEra Pekin",
            "slug": "nuera-pekin",
            "brand": "The Funnies Gummies",
            "product": "Pineapple Mango Mai Tai [1pk] (100mg)"
          }
        }
      }
    },
    {
      "city": "Peoria Heights",
      "cells": {
        "eighth": {
          "typical": 35.65,
          "stores": 1,
          "low": {
            "otd": 35.65,
            "store": "Cookies Peoria Heights",
            "slug": "cookies-peoria-heights",
            "brand": "Daze Off",
            "product": "Process S"
          }
        },
        "cart_1g": {
          "typical": 57.88,
          "stores": 1,
          "low": {
            "otd": 57.88,
            "store": "Cookies Peoria Heights",
            "slug": "cookies-peoria-heights",
            "brand": "Cookies",
            "product": "Apples & Bananas"
          }
        },
        "gummies_100mg": {
          "typical": 16.67,
          "stores": 1,
          "low": {
            "otd": 16.67,
            "store": "Cookies Peoria Heights",
            "slug": "cookies-peoria-heights",
            "brand": "Hijinx",
            "product": "Chill Chunks (2pk) (RSO)"
          }
        }
      }
    },
    {
      "city": "Bloomington",
      "cells": {
        "eighth": {
          "typical": 35.650000000000006,
          "stores": 2,
          "low": {
            "otd": 22.92,
            "store": "Beyond Hello Bloomington",
            "slug": "beyond-hello-bloomington",
            "brand": "Good Green",
            "product": "Black Maple #22"
          }
        },
        "cart_1g": {
          "typical": 42.32,
          "stores": 2,
          "low": {
            "otd": 30.38,
            "store": "Beyond Hello Bloomington",
            "slug": "beyond-hello-bloomington",
            "brand": "&Shine",
            "product": "Blueberry"
          }
        },
        "gummies_100mg": {
          "typical": 14.065000000000001,
          "stores": 2,
          "low": {
            "otd": 12.5,
            "store": "Beyond Hello Bloomington",
            "slug": "beyond-hello-bloomington",
            "brand": "incredibles",
            "product": "Comets Strawberry Supernova [10pk] (100mg)"
          }
        }
      }
    }
  ]
};

export const PRICE_CHECKS: PriceCheckMonth[] = [DEC_2026];

export const latestPriceCheck = (): PriceCheckMonth => PRICE_CHECKS[0];

export const priceCheckByMonth = (month: string): PriceCheckMonth | null =>
  PRICE_CHECKS.find((m) => m.month === month) || null;
