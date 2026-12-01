import type { Schema, Struct } from '@strapi/strapi';

export interface LandingCard extends Struct.ComponentSchema {
  collectionName: 'components_landing_card';
  info: {
    description: 'Titled card with description and optional image';
    displayName: 'Card';
  };
  attributes: {
    desc: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface LandingCardGrid extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_card_grid';
  info: {
    description: 'Titled section with a lead and a grid of titled cards (why / safety / designed / intelligence / multiangle)';
    displayName: 'CardGrid';
  };
  attributes: {
    cards: Schema.Attribute.Component<'landing.card', true>;
    eyebrow: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    lead: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface LandingCompare extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_compare';
  info: {
    description: 'Comparison table: label plus two named columns (compare)';
    displayName: 'Compare';
  };
  attributes: {
    colLeft: Schema.Attribute.String;
    colRight: Schema.Attribute.String;
    eyebrow: Schema.Attribute.String;
    rows: Schema.Attribute.Component<'landing.compare-row', true>;
    title: Schema.Attribute.String;
  };
}

export interface LandingCompareRow extends Struct.ComponentSchema {
  collectionName: 'components_landing_compare_row';
  info: {
    description: 'One comparison row: label plus left/right values';
    displayName: 'CompareRow';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    left: Schema.Attribute.String;
    right: Schema.Attribute.String;
  };
}

export interface LandingCta extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_cta';
  info: {
    description: 'Closing call to action (cta)';
    displayName: 'Cta';
  };
  attributes: {
    eyebrow: Schema.Attribute.String;
    text: Schema.Attribute.Text;
    title: Schema.Attribute.String;
    visit: Schema.Attribute.String;
  };
}

export interface LandingHero extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_hero';
  info: {
    description: 'Landing hero: kicker, two-line title, lead, stats and optional badges';
    displayName: 'Hero';
  };
  attributes: {
    badgeText: Schema.Attribute.String;
    badgeTitle: Schema.Attribute.String;
    ctaPrimary: Schema.Attribute.String;
    ctaSecondary: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    kicker: Schema.Attribute.String;
    lead: Schema.Attribute.Text;
    stats: Schema.Attribute.Component<'shared.stat', true>;
    title1: Schema.Attribute.String;
    title2: Schema.Attribute.String;
  };
}

export interface LandingNozzle extends Struct.ComponentSchema {
  collectionName: 'components_landing_nozzle';
  info: {
    description: 'Nozzle row used by the spray section';
    displayName: 'Nozzle';
  };
  attributes: {
    desc: Schema.Attribute.Text;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String;
  };
}

export interface LandingOutput extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_output';
  info: {
    description: 'Big-number highlight plus label/value rows (output)';
    displayName: 'Output';
  };
  attributes: {
    bigNumber: Schema.Attribute.String;
    eyebrow: Schema.Attribute.String;
    note: Schema.Attribute.Text;
    rows: Schema.Attribute.Component<'shared.spec-row', true>;
    title: Schema.Attribute.String;
    unitTitle: Schema.Attribute.String;
  };
}

export interface LandingScenario extends Struct.ComponentSchema {
  collectionName: 'components_landing_scenario';
  info: {
    description: 'Scenario card: title, description and optional image';
    displayName: 'Scenario';
  };
  attributes: {
    desc: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface LandingScenarioList extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_scenario_list';
  info: {
    description: 'Titled section with scenario cards (scenarios)';
    displayName: 'ScenarioList';
  };
  attributes: {
    eyebrow: Schema.Attribute.String;
    items: Schema.Attribute.Component<'landing.scenario', true>;
    lead: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface LandingSpecList extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_spec_list';
  info: {
    description: 'Titled section with a lead and label/value rows (specs)';
    displayName: 'SpecList';
  };
  attributes: {
    eyebrow: Schema.Attribute.String;
    lead: Schema.Attribute.Text;
    rows: Schema.Attribute.Component<'shared.spec-row', true>;
    title: Schema.Attribute.String;
  };
}

export interface LandingSpray extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_spray';
  info: {
    description: 'Spray/nozzle section with a lead and nozzle rows (spray)';
    displayName: 'Spray';
  };
  attributes: {
    eyebrow: Schema.Attribute.String;
    lead: Schema.Attribute.Text;
    nozzles: Schema.Attribute.Component<'landing.nozzle', true>;
    title: Schema.Attribute.String;
  };
}

export interface LandingStrip extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_strip';
  info: {
    description: 'Horizontal KPI strip: label/value pairs';
    displayName: 'Strip';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.stat', true>;
  };
}

export interface LandingVideo extends Struct.ComponentSchema {
  collectionName: 'components_landing_blocks_video';
  info: {
    description: 'Titled video embed (video)';
    displayName: 'Video';
  };
  attributes: {
    eyebrow: Schema.Attribute.String;
    title: Schema.Attribute.String;
    url: Schema.Attribute.String;
  };
}

export interface SectionsApplications extends Struct.ComponentSchema {
  collectionName: 'components_sections_applications';
  info: {
    displayName: 'Applications';
  };
  attributes: {
    description: Schema.Attribute.Text;
    items: Schema.Attribute.Component<'shared.application', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsEditions extends Struct.ComponentSchema {
  collectionName: 'components_sections_editions';
  info: {
    displayName: 'Editions';
  };
  attributes: {
    description: Schema.Attribute.Text;
    headers: Schema.Attribute.JSON;
    kitList: Schema.Attribute.Text;
    kitTitle: Schema.Attribute.String;
    rows: Schema.Attribute.JSON;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsEndurance extends Struct.ComponentSchema {
  collectionName: 'components_sections_endurances';
  info: {
    displayName: 'Endurance';
  };
  attributes: {
    description: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    note: Schema.Attribute.Text;
    points: Schema.Attribute.Component<'shared.stat', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsFaq extends Struct.ComponentSchema {
  collectionName: 'components_sections_faqs';
  info: {
    displayName: 'FAQ';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.faq', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsFeatureBlock extends Struct.ComponentSchema {
  collectionName: 'components_sections_feature_blocks';
  info: {
    description: 'generic titled section with item list; covers payload pod / safety / autonomy / ground control / payload ecosystem / deployments';
    displayName: 'FeatureBlock';
  };
  attributes: {
    description: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    items: Schema.Attribute.Component<'shared.feature-item', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsOverview extends Struct.ComponentSchema {
  collectionName: 'components_sections_overviews';
  info: {
    displayName: 'Overview';
  };
  attributes: {
    body: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    stats: Schema.Attribute.Component<'shared.stat', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsQuoteCta extends Struct.ComponentSchema {
  collectionName: 'components_sections_quote_ctas';
  info: {
    displayName: 'QuoteCta';
  };
  attributes: {
    description: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsShowcase extends Struct.ComponentSchema {
  collectionName: 'components_sections_showcases';
  info: {
    displayName: 'Showcase';
  };
  attributes: {
    caption: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    media: Schema.Attribute.Media<'images' | 'videos'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsSpecifications extends Struct.ComponentSchema {
  collectionName: 'components_sections_specifications';
  info: {
    displayName: 'Specifications';
  };
  attributes: {
    rows: Schema.Attribute.Component<'shared.spec-row', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedApplication extends Struct.ComponentSchema {
  collectionName: 'components_shared_applications';
  info: {
    displayName: 'Application';
  };
  attributes: {
    description: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedFaq extends Struct.ComponentSchema {
  collectionName: 'components_shared_faqs';
  info: {
    displayName: 'FAQ';
  };
  attributes: {
    answer: Schema.Attribute.Text & Schema.Attribute.Required;
    question: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedFeatureItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_feature_items';
  info: {
    description: 'titled item with optional spec chip and image; spec also stores payload code / deployment category';
    displayName: 'FeatureItem';
  };
  attributes: {
    description: Schema.Attribute.Text;
    image: Schema.Attribute.Media<'images'>;
    spec: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedMetaSocial extends Struct.ComponentSchema {
  collectionName: 'components_shared_meta_socials';
  info: {
    description: 'Per-network social sharing metadata (Facebook / Twitter)';
    displayName: 'metaSocial';
    icon: 'project-diagram';
  };
  attributes: {
    description: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }> &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 65;
      }>;
    image: Schema.Attribute.Media<'images'>;
    socialNetwork: Schema.Attribute.Enumeration<['Facebook', 'Twitter']> &
      Schema.Attribute.Required;
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }> &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: 'Search + social metadata. Localized per language.';
    displayName: 'seo';
    icon: 'search';
  };
  attributes: {
    canonicalURL: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
    keywords: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
    metaDescription: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }> &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    metaImage: Schema.Attribute.Media<'images'>;
    metaRobots: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
    metaSocial: Schema.Attribute.Component<'shared.meta-social', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
    metaTitle: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }> &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
    metaViewport: Schema.Attribute.String;
    structuredData: Schema.Attribute.JSON;
  };
}

export interface SharedSpecRow extends Struct.ComponentSchema {
  collectionName: 'components_shared_spec_rows';
  info: {
    displayName: 'SpecRow';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.Text & Schema.Attribute.Required;
  };
}

export interface SharedStat extends Struct.ComponentSchema {
  collectionName: 'components_shared_stats';
  info: {
    description: 'key metric pair, e.g. Max payload / 15kg';
    displayName: 'Stat';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'landing.card': LandingCard;
      'landing.card-grid': LandingCardGrid;
      'landing.compare': LandingCompare;
      'landing.compare-row': LandingCompareRow;
      'landing.cta': LandingCta;
      'landing.hero': LandingHero;
      'landing.nozzle': LandingNozzle;
      'landing.output': LandingOutput;
      'landing.scenario': LandingScenario;
      'landing.scenario-list': LandingScenarioList;
      'landing.spec-list': LandingSpecList;
      'landing.spray': LandingSpray;
      'landing.strip': LandingStrip;
      'landing.video': LandingVideo;
      'sections.applications': SectionsApplications;
      'sections.editions': SectionsEditions;
      'sections.endurance': SectionsEndurance;
      'sections.faq': SectionsFaq;
      'sections.feature-block': SectionsFeatureBlock;
      'sections.overview': SectionsOverview;
      'sections.quote-cta': SectionsQuoteCta;
      'sections.showcase': SectionsShowcase;
      'sections.specifications': SectionsSpecifications;
      'shared.application': SharedApplication;
      'shared.faq': SharedFaq;
      'shared.feature-item': SharedFeatureItem;
      'shared.meta-social': SharedMetaSocial;
      'shared.seo': SharedSeo;
      'shared.spec-row': SharedSpecRow;
      'shared.stat': SharedStat;
    }
  }
}
