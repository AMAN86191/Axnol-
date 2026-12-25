import React, {useCallback, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import RenderHTML from 'react-native-render-html';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  ArrowDown,
  Award,
  Building2,
  Car,
  ChevronRight,
  ClipboardCheck,
  Droplets,
  Factory,
  FlaskConical,
  Fuel,
  Globe,
  Handshake,
  Leaf,
  Mail,
  MapPin,
  Mountain,
  Package,
  Phone,
  Plane,
  Quote,
  ShieldCheck,
  Target,
  Truck,
  Users,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react-native';
import type {LucideIcon} from 'lucide-react-native';
import {useFocusEffect} from '@react-navigation/native';
import CommonHeader from '../../components/ui/CommonHeader';
import {colors, fontSize, radius, scale, shadows, spacing} from '../../theme';
import Logo from '../../components/ui/Logo';
import {useAppDispatch, useAppSelector} from '../../redux/hooks';
import {fetchAboutUsSlice, fetchMissionVisionSlice} from '../../redux/ContentSlice';
import { navigationRef } from '../../navigation/navigationRef';

interface OfferingProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

interface IndustryProps {
  icon: LucideIcon;
  label: string;
}

interface StrengthProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

interface StatProps {
  icon: LucideIcon;
  value: string;
  label: string;
  tint: string;
}

interface ContactRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
  onPress?: () => void;
}

interface ProcessStepProps {
  step: number;
  icon: LucideIcon;
  title: string;
  description: string;
}

interface FaqItemProps {
  question: string;
  answer: string;
}

const OFFERINGS: OfferingProps[] = [
  {
    icon: Droplets,
    title: 'Specialty Lubricants',
    description:
      'Quality lubricants and greases manufactured for diverse industrial needs.',
  },
  {
    icon: Package,
    title: 'Base Oils & Waxes',
    description:
      'Base oils and paraffin waxes sourced from international refineries.',
  },
  {
    icon: Globe,
    title: 'Global Reach',
    description:
      'Serving domestic markets and exporting to international destinations.',
  },
  {
    icon: Handshake,
    title: 'Technical Partnerships',
    description:
      'Sharing technology and expertise with partners to improve product quality.',
  },
];

const PRODUCT_CATEGORIES: string[] = [
  'Lubricating Oils',
  'Industrial Greases',
  'Base Oil',
  'Chemical & Additives',
  'Punching Oils',
  'Food Grade Lubricants',
];

const INDUSTRIES: IndustryProps[] = [
  {icon: Car, label: 'Automotive'},
  {icon: Factory, label: 'Steel'},
  {icon: Building2, label: 'Cement'},
  {icon: Plane, label: 'Aviation'},
  {icon: Wheat, label: 'Agriculture'},
  {icon: Mountain, label: 'Mining'},
  {icon: UtensilsCrossed, label: 'Food Processing'},
  {icon: Fuel, label: 'Oil & Gas'},
];

const STRENGTHS: StrengthProps[] = [
  {
    icon: ShieldCheck,
    title: 'Quality & Consistency',
    description:
      'Committed to consistent quality products, regularity in supply and services.',
  },
  {
    icon: Users,
    title: 'Strong Partnerships',
    description:
      'Lasting relationships built with customers, partners and stakeholders.',
  },
  {
    icon: Target,
    title: 'Operational Excellence',
    description:
      'Delivering reliable performance while improving efficiency across operations.',
  },
  {
    icon: Leaf,
    title: 'Environmental Responsibility',
    description:
      'Supporting environmentally conscious practices and efficient use of resources.',
  },
];

const STATS: StatProps[] = [
  {icon: Award, value: '1959', label: 'Trusted Since', tint: colors.primary},
  {icon: Globe, value: '67+', label: 'Years of Leadership', tint: colors.accent},
  {
    icon: Handshake,
    value: 'Global',
    label: 'Sourcing & Exports',
    tint: colors.primary,
  },
];

const PROCESS_STEPS: ProcessStepProps[] = [
  {
    step: 1,
    icon: Droplets,
    title: 'Raw Material Sourcing',
    description:
      'We source base oils, additives, and essential materials according to product specifications.',
  },
  {
    step: 2,
    icon: FlaskConical,
    title: 'Formulation & Blending',
    description:
      'Materials are blended according to formulations and the requirements of each lubricant product.',
  },
  {
    step: 3,
    icon: ClipboardCheck,
    title: 'Quality Control',
    description:
      'Products undergo relevant quality checks to assess compliance with defined specifications.',
  },
  {
    step: 4,
    icon: Package,
    title: 'Packaging & Dispatch',
    description:
      'Approved products are packaged and prepared for safe handling and timely dispatch.',
  },
  {
    step: 5,
    icon: Truck,
    title: 'Distribution & Delivery',
    description:
      'We supply products to customers and distribution partners across domestic and international markets.',
  },
];

const FAQS: FaqItemProps[] = [
  {
    question: 'What products does Axnol manufacture?',
    answer:
      'Axnol manufactures specialty lubricants and greases for diverse industrial applications, supporting performance and operational requirements.',
  },
  {
    question: 'Which industries does Axnol serve?',
    answer:
      'We serve automotive, steel, cement, aviation, agriculture, mining, food processing, and various other industrial sectors.',
  },
  {
    question: 'Does Axnol supply industrial lubricants?',
    answer:
      'Yes, we offer lubrication solutions for industrial applications, including MRO, forging, punching, and metalworking.',
  },
  {
    question: 'Does Axnol supply base oils and waxes?',
    answer:
      'Yes, we source and supply base oils and paraffin waxes according to customer demand and product specifications.',
  },
  {
    question: 'Does Axnol serve international markets?',
    answer:
      'Yes, our business includes international sourcing and exports to markets including Nepal, Bangladesh, Sri Lanka, and African countries.',
  },
  {
    question: 'Can Axnol develop customized lubricant solutions?',
    answer:
      'We work toward meeting specific customer and OEM requirements through technical development and product evaluation.',
  },
  {
    question: 'How does Axnol approach product quality?',
    answer:
      'We focus on technical development, product specifications, and quality checks to support reliable industrial lubrication performance.',
  },
  {
    question: 'How can I enquire about Axnol products?',
    answer:
      'Contact our team through the app to discuss your application, product requirements, and business enquiries.',
  },
];

const CONTACT_ROWS: ContactRowProps[] = [
  {
    icon: MapPin,
    label: 'Registered Office',
    value:
      'Shanti Niketan - Kh 65, Ground Floor, Bhawaninagar, Murlipura-302039, Jaipur, Rajasthan, India',
  },
  {
    icon: Factory,
    label: 'Factory',
    value:
      'Plot No-3-4, Sai Kripa Industrial Extension, Jatawali, Jaipur, Rajasthan, India',
  },
  {
    icon: Phone,
    label: 'Phone',
    value: '009194390989999',
    onPress: () => Linking.openURL('tel:00919439098999').catch(() => {}),
  },
  {
    icon: Mail,
    label: 'Email',
    value: 'contact@axnol.in',
    onPress: () => Linking.openURL('mailto:contact@axnol.in').catch(() => {}),
  },
  {
    icon: Globe,
    label: 'Website',
    value: 'axnol.tambimotors.com',
    onPress: () =>
      Linking.openURL('https://axnol.tambimotors.com').catch(() => {}),
  },
];

interface SectionHeadingProps {
  title: string;
  subtitle: string;
}

const SectionHeading: React.FC<SectionHeadingProps> = ({title, subtitle}) => (
  <View style={styles.sectionHeading}>
    <View style={styles.sectionAccentBar} />
    <View style={styles.sectionHeadingText}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionSubtitle}>{subtitle}</Text>
    </View>
  </View>
);

const OfferingTile: React.FC<OfferingProps> = ({
  icon: Icon,
  title,
  description,
}) => (
  <View style={styles.offeringTile}>
    <View style={styles.offeringIconWrap}>
      <Icon size={scale(19)} color={colors.primary} strokeWidth={2.2} />
    </View>
    <Text style={styles.offeringTitle}>{title}</Text>
    <Text style={styles.offeringDescription}>{description}</Text>
  </View>
);

const StrengthRow: React.FC<StrengthProps & {isLast: boolean}> = ({
  icon: Icon,
  title,
  description,
  isLast,
}) => (
  <View style={[styles.strengthRow, !isLast && styles.rowDivider]}>
    <View style={styles.strengthIconWrap}>
      <Icon size={scale(16)} color={colors.primary} strokeWidth={2.2} />
    </View>
    <View style={styles.strengthTextWrap}>
      <Text style={styles.strengthTitle}>{title}</Text>
      <Text style={styles.strengthDescription}>{description}</Text>
    </View>
  </View>
);

const ProcessStepRow: React.FC<ProcessStepProps & {isLast: boolean}> = ({
  step,
  icon: Icon,
  title,
  description,
  isLast,
}) => (
  <View style={styles.processRow}>
    <View style={styles.processRail}>
      <View style={styles.processDot}>
        <Text style={styles.processDotText}>
          {String(step).padStart(2, '0')}
        </Text>
      </View>
      {!isLast && <View style={styles.processLine} />}
    </View>
    <View style={[styles.processCard, !isLast && styles.processCardSpacing]}>
      <View style={styles.processCardHead}>
        <View style={styles.processIconWrap}>
          <Icon size={scale(15)} color={colors.primary} strokeWidth={2.3} />
        </View>
        <Text style={styles.processTitle}>{title}</Text>
      </View>
      <Text style={styles.processDescription}>{description}</Text>
    </View>
  </View>
);

const FaqRow: React.FC<FaqItemProps & {index: number}> = ({
  question,
  answer,
  index,
}) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.faqItem}>
      <TouchableOpacity
        style={styles.faqHeader}
        activeOpacity={0.7}
        onPress={() => setOpen(prev => !prev)}>
        <Text style={styles.faqNumber}>{String(index + 1).padStart(2, '0')}</Text>
        <Text style={styles.faqQuestion}>{question}</Text>
        <ArrowDown
          size={scale(16)}
          color={colors.primary}
          strokeWidth={2.4}
          style={open ? styles.faqChevronOpen : undefined}
        />
      </TouchableOpacity>
      {open && <Text style={styles.faqAnswer}>{answer}</Text>}
    </View>
  );
};

const ContactRow: React.FC<ContactRowProps & {isLast: boolean}> = ({
  icon: Icon,
  label,
  value,
  onPress,
  isLast,
}) => {
  const content = (
    <>
      <View style={styles.contactIconWrap}>
        <Icon size={scale(16)} color={colors.primary} strokeWidth={2.2} />
      </View>
      <View style={styles.contactTextWrap}>
        <Text style={styles.contactLabel}>{label}</Text>
        <Text style={[styles.contactValue, onPress && styles.contactAction]}>
          {value}
        </Text>
      </View>
      {onPress ? (
        <ChevronRight
          size={scale(16)}
          color={colors.textMuted}
          strokeWidth={2.2}
        />
      ) : null}
    </>
  );

  return onPress ? (
    <TouchableOpacity
      style={[styles.contactRow, !isLast && styles.rowDivider]}
      activeOpacity={0.7}
      onPress={onPress}>
      {content}
    </TouchableOpacity>
  ) : (
    <View style={[styles.contactRow, !isLast && styles.rowDivider]}>
      {content}
    </View>
  );
};

const htmlTagsStyles = {
  p: {marginTop: 0, marginBottom: 10, color: '#475569', fontSize: 13, lineHeight: 21},
  li: {color: '#475569', fontSize: 13, lineHeight: 21, marginBottom: 4},
  ul: {marginTop: 4, marginBottom: 0, paddingLeft: 18},
  strong: {color: '#0F172A', fontWeight: '700' as const},
  b: {color: '#0F172A', fontWeight: '700' as const},
};

export const AboutScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const dispatch = useAppDispatch();
  const {aboutUs, aboutUsLoading, missionVision, missionVisionLoading} = useAppSelector((s: any) => s.content);

  useFocusEffect(
    useCallback(() => {
      dispatch(fetchAboutUsSlice())
        .unwrap()
        .then(data => console.log('[AboutScreen] about-us response:', data))
        .catch(err => console.log('[AboutScreen] about-us error:', err));
      dispatch(fetchMissionVisionSlice())
        .unwrap()
        .then(data => console.log('[AboutScreen] mission-vision response:', data))
        .catch(err => console.log('[AboutScreen] mission-vision error:', err));
    }, [dispatch]),
  );

  const aboutDescription = String(aboutUs?.description || '').trim();
  const mission = missionVision?.mission;
  const vision = missionVision?.vision;
  const pillars = missionVision?.strategic_pillars;
  const futureGoals = missionVision?.future_goals;
  const roadmap = missionVision?.roadmap;
  const commitment = missionVision?.commitment;
  const contentWidth = Math.max(0, width - spacing.lg * 2 - scale(36));
  const htmlBaseStyle = useMemo(() => ({color: '#475569', fontSize: 13, lineHeight: 21}), []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <CommonHeader
        title="About Us"
        titleColor="#0F172A"
        iconColor="#0F172A"
        borderColor="#E8EDF3"
      />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: insets.bottom + scale(32)}}>
        {/* Hero — logo only */}
        <View style={styles.hero}>
          <View style={styles.heroContent}>
            <View style={styles.logoShadow}>
              <Logo height={scale(50)} />
            </View>

            <Text style={styles.heroTagline}>
              TRUSTED LUBRICATION EXPERTISE
            </Text>
            <Text style={styles.heroTitle}>
              Axnol Lubetech India Pvt. Ltd.
            </Text>

            <View style={styles.sincePill}>
              <Text style={styles.sincePillText}>
                Serving Industries Since 1959
              </Text>
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
              {STATS.map((stat, index) => (
                <React.Fragment key={stat.label}>
                  {index > 0 && <View style={styles.statDivider} />}
                  <View style={styles.statItem}>
                    <stat.icon
                      size={scale(16)}
                      color={stat.tint}
                      strokeWidth={2.2}
                    />
                    <Text style={styles.statValue}>{stat.value}</Text>
                    <Text style={styles.statLabel} numberOfLines={1}>
                      {stat.label}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {/* About */}
          <View style={styles.card}>
            <SectionHeading title="About Axnol" subtitle="Who we are" />
            {aboutUsLoading && !aboutDescription ? (
              <ActivityIndicator color={colors.primary} style={{marginVertical: spacing.md}} />
            ) : aboutDescription ? (
              <RenderHTML
                contentWidth={contentWidth}
                source={{html: aboutDescription}}
                baseStyle={htmlBaseStyle}
                tagsStyles={htmlTagsStyles}
              />
            ) : (
              <Text style={styles.bodyText}>About information is not available right now.</Text>
            )}
          </View>

          {/* Mission */}
          {/* <View style={styles.card}>
            <SectionHeading
              title={mission?.heading || 'Our Mission'}
              subtitle={mission?.eyebrow || 'What drives us'}
            />
            {missionVisionLoading && !mission ? (
              <ActivityIndicator color={colors.primary} style={{marginVertical: spacing.md}} />
            ) : mission ? (
              <>
                {mission?.image ? <Image source={{uri: mission.image}} style={styles.mvImage} resizeMode="cover" /> : null}
                {mission?.subheading ? <Text style={styles.mvSubheading}>{mission.subheading}</Text> : null}
                {mission?.description ? (
                  <RenderHTML contentWidth={contentWidth} source={{html: String(mission.description)}} baseStyle={htmlBaseStyle} tagsStyles={htmlTagsStyles} />
                ) : null}
              </>
            ) : (
              <Text style={styles.bodyText}>Mission information is not available.</Text>
            )}
          </View> */}

          {/* Strategic Pillars / Mission in Action */}
          {/* {pillars?.items?.length ? (
            <View style={styles.card}>
              <SectionHeading title={pillars.heading || 'Mission in Action'} subtitle={pillars.eyebrow || 'What drives us'} />
              <View style={styles.pillarGrid}>
                {pillars.items.map((item: any, index: number) => (
                  <View key={`${item.title}-${index}`} style={styles.pillarTile}>
                    <View style={[styles.pillarIconWrap, {backgroundColor: index % 2 === 0 ? colors.primaryLight : colors.accentLight}]}>
                      <Target size={scale(16)} color={index % 2 === 0 ? colors.primary : colors.accentDark} strokeWidth={2.2} />
                    </View>
                    <Text style={styles.pillarTitle}>{item.title}</Text>
                    {item.short_description ? <Text style={styles.pillarDesc}>{item.short_description}</Text> : null}
                  </View>
                ))}
              </View>
            </View>
          ) : null} */}

          {/* Vision */}
          {/* <View style={styles.card}>
            <SectionHeading title={vision?.heading || 'Our Vision'} subtitle={vision?.eyebrow || 'Responsible growth'} />
            {missionVisionLoading && !vision ? (
              <ActivityIndicator color={colors.primary} style={{marginVertical: spacing.md}} />
            ) : vision ? (
              <>
                {vision?.image ? <Image source={{uri: vision.image}} style={styles.mvImage} resizeMode="cover" /> : null}
                {vision?.subheading ? <Text style={styles.mvSubheading}>{vision.subheading}</Text> : null}
                {vision?.description ? (
                  <RenderHTML contentWidth={contentWidth} source={{html: String(vision.description)}} baseStyle={htmlBaseStyle} tagsStyles={htmlTagsStyles} />
                ) : null}
                {vision?.ambitions?.length ? (
                  <View style={styles.ambitionList}>
                    {vision.ambitions.map((item: any, index: number) => (
                      <View key={`${item.title}-${index}`} style={[styles.ambitionRow, index < vision.ambitions.length - 1 && styles.rowDivider]}>
                        <View style={[styles.ambitionIcon, {backgroundColor: index % 2 === 0 ? colors.primaryLight : colors.accentLight}]}>
                          <Globe size={scale(15)} color={index % 2 === 0 ? colors.primary : colors.accentDark} strokeWidth={2.2} />
                        </View>
                        <View style={{flex: 1}}>
                          <Text style={styles.ambitionTitle}>{item.title}</Text>
                          {item.short_description ? <Text style={styles.ambitionDesc}>{item.short_description}</Text> : null}
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={styles.bodyText}>Vision information is not available.</Text>
            )}
          </View> */}

          {/* Future Goals / Strategic Pillars */}
          {/* {futureGoals?.items?.length ? (
            <View style={styles.card}>
              <SectionHeading title={futureGoals.heading || 'Our Strategic Pillars'} subtitle={futureGoals.eyebrow || 'Strategic focus'} />
              <View style={{gap: spacing.md}}>
                {futureGoals.items.map((item: any, index: number) => (
                  <View key={`${item.title}-${index}`} style={styles.goalCard}>
                    {item.image ? <Image source={{uri: item.image}} style={styles.goalImage} resizeMode="cover" /> : null}
                    <View style={styles.goalBody}>
                      <Text style={styles.goalTitle}>{item.title}</Text>
                      {item.description ? <Text style={styles.goalDesc}>{item.description}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : null} */}

          {/* Roadmap */}
          {/* {roadmap?.items?.length ? (
            <View style={styles.card}>
              <SectionHeading title={roadmap.heading || 'Where We Are Headed'} subtitle={roadmap.eyebrow || 'Our journey'} />
              <View>
                {roadmap.items.map((item: any, index: number) => {
                  const isLast = index === roadmap.items.length - 1;
                  return (
                    <View key={`${item.title}-${index}`} style={styles.processRow}>
                      <View style={styles.processLeft}>
                        <View style={styles.processCircle}>
                          <Text style={styles.processStepNum}>{index + 1}</Text>
                        </View>
                        {!isLast ? <View style={styles.processConnector} /> : null}
                      </View>
                      <View style={[styles.processContent, !isLast && styles.processContentSpaced]}>
                        {item.milestone_label ? <Text style={styles.milestoneLabel}>{item.milestone_label}</Text> : null}
                        <Text style={styles.processTitle}>{item.title}</Text>
                        {item.description ? <Text style={styles.processDescription}>{item.description}</Text> : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null} */}

          {/* Commitment */}
          {/* {commitment ? (
            <View style={styles.card}>
              <SectionHeading title={commitment.heading || 'Our Commitment'} subtitle={commitment.eyebrow || 'Our commitment'} />
              {commitment.image ? <Image source={{uri: commitment.image}} style={styles.commitmentImage} resizeMode="cover" /> : null}
              {commitment.description ? (
                <RenderHTML contentWidth={contentWidth} source={{html: String(commitment.description)}} baseStyle={htmlBaseStyle} tagsStyles={htmlTagsStyles} />
              ) : null}
              {commitment.button_text ? (
                <TouchableOpacity
                  style={styles.commitmentBtn}
                  activeOpacity={0.85}
                  onPress={() => {
                   navigationRef.navigate('con')
                  }}>
                  <Text style={styles.commitmentBtnText}>{commitment.button_text}</Text>
                  <ChevronRight size={scale(16)} color="#FFFFFF" />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null} */}

          {/*
            API me data nahi hai, isliye ye static sections comment kiye gaye:
            - What We Do / Product Categories (OFFERINGS, PRODUCT_CATEGORIES)
            - Industries We Serve (INDUSTRIES)
            - Why Choose Axnol (STRENGTHS)
            - Our Work Process (PROCESS_STEPS)
            - Chairman's Message
            - FAQ (FAQS)
          */}

          {/* Get in Touch */}
          <View style={styles.card}>
            <SectionHeading
              title="Get in Touch"
              subtitle="We would love to hear from you"
            />
            <View>
              {CONTACT_ROWS.map((row, index) => (
                <ContactRow
                  key={row.label}
                  {...row}
                  isLast={index === CONTACT_ROWS.length - 1}
                />
              ))}
            </View>
          </View>

          <Text style={styles.footerNote}>
            ? {new Date().getFullYear()} Axnol Lubetech India Pvt. Ltd.
            {'\n'}All Rights Reserved.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },

  /* Hero ΓÇö logo only */
  hero: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  heroContent: {
    alignItems: 'center',
  },
  logoShadow: {
    shadowColor: '#0A3B74',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  heroTagline: {
    fontSize: scale(9),
    fontWeight: '800',
    letterSpacing: 1.6,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  heroTitle: {
    fontSize: scale(20),
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: scale(3),
  },
  sincePill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: scale(8),
    paddingHorizontal: scale(12),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
    backgroundColor: colors.accentLight,
    borderWidth: 1,
    borderColor: '#FCD98A',
  },
  sincePillText: {
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.accentDark,
    letterSpacing: 0.1,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: scale(2),
  },
  statDivider: {
    width: 1,
    height: scale(34),
    backgroundColor: colors.border,
    marginHorizontal: scale(6),
  },
  statValue: {
    fontSize: scale(15),
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: scale(9.5),
    fontWeight: '600',
    color: colors.textMuted,
  },

  /* Body */
  body: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    ...shadows.small,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  sectionAccentBar: {
    width: scale(3),
    height: scale(32),
    borderRadius: scale(2),
    backgroundColor: colors.primary,
    marginRight: spacing.sm + scale(3),
    marginTop: scale(1),
  },
  sectionHeadingText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: scale(15),
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    lineHeight: scale(20),
  },
  sectionSubtitle: {
    fontSize: scale(11),
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: scale(1),
  },

  /* About */
  bodyText: {
    fontSize: fontSize.sm,
    lineHeight: scale(19),
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    textAlign: 'justify',
  },
  quoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(8),
    backgroundColor: colors.accentLight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FCE7B8',
    padding: scale(11),
    marginTop: scale(2),
  },
  quoteIcon: {
    marginTop: scale(2),
  },
  quoteText: {
    flex: 1,
    fontSize: scale(11.5),
    lineHeight: scale(17),
    fontStyle: 'italic',
    fontWeight: '600',
    color: colors.text,
  },

  /* What we do */
  offeringGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  offeringTile: {
    width: '48%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: scale(11),
  },
  offeringIconWrap: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(10),
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(8),
  },
  offeringTitle: {
    fontSize: scale(12),
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.1,
  },
  offeringDescription: {
    fontSize: scale(10),
    lineHeight: scale(14),
    color: colors.textSecondary,
    marginTop: scale(3),
    textAlign: 'justify',
  },
  innerDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  subLabel: {
    fontSize: scale(12),
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(7),
  },
  chip: {
    paddingHorizontal: scale(10),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
  },
  chipText: {
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.primary,
  },

  /* Industries */
  industryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: scale(9),
  },
  industryTile: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: scale(10),
    paddingHorizontal: scale(10),
  },
  industryIconWrap: {
    width: scale(31),
    height: scale(31),
    borderRadius: scale(9),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: scale(8),
  },
  industryLabel: {
    flex: 1,
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.1,
  },

  /* Vision */
  visionCard: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    overflow: 'hidden',
  },
  visionAccent: {
    width: scale(4),
    backgroundColor: colors.primary,
  },
  visionContent: {
    flex: 1,
    padding: scale(13),
  },
  visionText: {
    fontSize: scale(12.5),
    lineHeight: scale(19),
    fontWeight: '600',
    color: colors.text,
    textAlign: 'justify',
  },
  visionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    marginTop: scale(10),
  },
  mvSubheading: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: colors.primaryDark,
    marginBottom: scale(8),
    lineHeight: scale(20),
  },
  visionFooterText: {
    fontSize: scale(10.5),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.3,
  },

  /* Work process */
  processRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  processRail: {
    width: scale(34),
    alignItems: 'center',
  },
  processDot: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processDotText: {
    fontSize: scale(10.5),
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  processLine: {
    flex: 1,
    width: 2,
    backgroundColor: colors.border,
    marginVertical: scale(2),
  },
  processCard: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: scale(11),
    marginLeft: spacing.sm,
  },
  processCardSpacing: {
    marginBottom: scale(10),
  },
  processCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    marginBottom: scale(3),
  },
  processIconWrap: {
    width: scale(28),
    height: scale(28),
    borderRadius: scale(8),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processTitle: {
    flex: 1,
    fontSize: scale(12),
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.1,
  },
  processDescription: {
    fontSize: scale(10.5),
    lineHeight: scale(15),
    color: colors.textSecondary,
    textAlign: 'justify',
  },

  /* Chairman */
  chairmanBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: scale(12),
    gap: scale(8),
  },
  chairmanText: {
    fontSize: scale(11.5),
    lineHeight: scale(17),
    color: colors.textSecondary,
    textAlign: 'justify',
  },
  chairmanFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
    marginTop: scale(4),
    paddingTop: scale(10),
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  chairmanAvatar: {
    width: scale(40),
    height: scale(40),
    borderRadius: scale(20),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chairmanInitials: {
    fontSize: scale(13),
    fontWeight: '900',
    color: colors.primary,
  },
  chairmanName: {
    fontSize: scale(12.5),
    fontWeight: '800',
    color: colors.text,
  },
  chairmanRole: {
    fontSize: scale(10.5),
    color: colors.textMuted,
    marginTop: 1,
  },

  /* FAQ */
  faqList: {
    gap: scale(8),
  },
  faqItem: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: scale(11),
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(9),
  },
  faqNumber: {
    fontSize: scale(11),
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 0.2,
  },
  faqQuestion: {
    flex: 1,
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.text,
    lineHeight: scale(16),
  },
  faqChevronOpen: {
    transform: [{rotate: '180deg'}],
  },
  faqAnswer: {
    fontSize: scale(11),
    lineHeight: scale(16),
    color: colors.textSecondary,
    marginTop: scale(8),
    paddingLeft: scale(24),
    textAlign: 'justify',
  },

  /* Why choose */
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: scale(11),
  },
  strengthIconWrap: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(9),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  strengthTextWrap: {
    flex: 1,
  },
  strengthTitle: {
    fontSize: scale(12.5),
    fontWeight: '800',
    color: colors.text,
  },
  strengthDescription: {
    fontSize: scale(11),
    lineHeight: scale(16),
    color: colors.textSecondary,
    marginTop: scale(2),
    textAlign: 'justify',
  },

  /* Contact */
  contactRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: scale(11),
  },
  contactIconWrap: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(9),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  contactTextWrap: {
    flex: 1,
  },
  contactLabel: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contactValue: {
    fontSize: scale(11.5),
    lineHeight: scale(16),
    color: colors.text,
    fontWeight: '600',
    marginTop: scale(2),
  },
  contactAction: {
    color: colors.primary,
  },

  footerNote: {
    textAlign: 'center',
    fontSize: scale(10),
    lineHeight: scale(15),
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: scale(8),
  },

  mvImage: {
    width: '100%',
    height: scale(170),
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    backgroundColor: '#E2E8F0',
  },
  pillarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pillarTile: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    padding: spacing.md,
  },
  pillarIconWrap: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(8),
  },
  pillarTitle: {
    fontSize: fontSize.xs,
    fontWeight: '800',
    color: colors.text,
    marginBottom: scale(4),
  },
  pillarDesc: {
    fontSize: scale(10.5),
    color: colors.textSecondary,
    lineHeight: scale(16),
  },
  ambitionList: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  ambitionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  ambitionIcon: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambitionTitle: {
    fontSize: fontSize.xs,
    fontWeight: '800',
    color: colors.text,
    marginBottom: scale(2),
  },
  ambitionDesc: {
    fontSize: scale(10.5),
    color: colors.textSecondary,
    lineHeight: scale(16),
  },
  goalCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    overflow: 'hidden',
  },
  goalImage: {
    width: '100%',
    height: scale(140),
    backgroundColor: '#E2E8F0',
  },
  goalBody: {
    padding: spacing.md,
  },
  goalTitle: {
    fontSize: fontSize.sm,
    fontWeight: '800',
    color: colors.text,
    marginBottom: scale(4),
  },
  goalDesc: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: scale(18),
  },
  milestoneLabel: {
    alignSelf: 'flex-start',
    fontSize: scale(9),
    fontWeight: '800',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: scale(8),
    paddingVertical: scale(3),
    borderRadius: radius.pill,
    marginBottom: scale(6),
    overflow: 'hidden',
  },
  processLeft: {
    width: scale(30),
    alignItems: 'center',
  },
  processCircle: {
    width: scale(28),
    height: scale(28),
    borderRadius: scale(14),
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processStepNum: {
    color: '#FFFFFF',
    fontSize: scale(11),
    fontWeight: '800',
  },
  processConnector: {
    width: 2,
    flex: 1,
    backgroundColor: '#DCE8F5',
    marginTop: scale(4),
  },
  processContent: {
    flex: 1,
    paddingTop: scale(2),
  },
  processContentSpaced: {
    paddingBottom: spacing.lg,
  },
  commitmentImage: {
    width: '100%',
    height: scale(180),
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    backgroundColor: '#E2E8F0',
  },
  commitmentBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(6),
  },
  commitmentBtnText: {
    color: '#FFFFFF',
    fontSize: fontSize.sm,
    fontWeight: '800',
  },
});

export default AboutScreen;
