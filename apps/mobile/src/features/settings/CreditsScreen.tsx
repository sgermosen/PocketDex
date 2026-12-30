import brand from '../../../../../brand.json';
import { nav, openOutside } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import { Icon, Page, Row, Rows, Speaker, useText } from '../../ui/index.ts';
import { LETTERS, LicenceTray, SoftwareTray } from './Licences.tsx';
import { breakable } from './settings.ts';

/** Whose work is inside. Their own words stay as they want to be named; what is ours around them is a thank you. */
export function CreditsScreen() {
  const t = useText();
  const link = (icon: IconName, title: string, text: string, url: string, testID: string) => (
    <Row
      icon={icon}
      title={title}
      text={text}
      end={<Icon name="sign-link" size={24} />}
      onPress={() => void openOutside(url)}
      testID={testID}
    />
  );
  return (
    <Page title={t('settings.credits.title')} icon="emote-heart" onBack={nav.back} ground="paper" testID="credits">
      <Speaker text={t('settings.credits.hello')} face="happy" />
      <Rows>
        {link('story', brand.game, t('settings.credits.code'), brand.repository, 'credit-code')}
        {link('map', breakable(t('settings.credits.map')), t('settings.credits.mapText'), COPYRIGHT.map, 'credit-map')}
        {link('room', t('settings.credits.lens'), t('ar.google.words'), COPYRIGHT.google, 'credit-lens')}
        {link(
          'place-globe',
          t('settings.credits.towns'),
          t('settings.credits.townsText'),
          COPYRIGHT.towns,
          'credit-towns',
        )}
        {link('approvals', 'CC BY 4.0', t('settings.credits.townsLicence'), COPYRIGHT.ccBy, 'credit-licence')}
        <Row
          icon="tab-album"
          title={t('settings.credits.letters')}
          text={t('settings.credits.lettersText', { fonts: t.list(LETTERS) })}
          onPress={() => nav.tray(LicenceTray, { names: LETTERS }, { tall: true })}
          testID="credit-letters"
        />
        <Row
          icon="storage"
          title={t('settings.credits.software')}
          text={t('settings.credits.softwareText')}
          onPress={() => nav.tray(SoftwareTray, undefined, { tall: true })}
          testID="credit-software"
        />
      </Rows>
    </Page>
  );
}

const COPYRIGHT = {
  map: 'https://www.openstreetmap.org/copyright',
  google: 'https://policies.google.com/privacy',
  towns: 'https://www.geonames.org',
  ccBy: 'https://creativecommons.org/licenses/by/4.0/',
} as const;
