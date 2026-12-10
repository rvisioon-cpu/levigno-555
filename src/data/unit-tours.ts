const kuulaOptions = '?logo=-1&card=1&info=0&fs=1&vr=1&zoom=1&gyro=0&initload=0&thumbs=3&inst=es';

const kuulaTour = (collectionId: string) =>
  `https://kuula.co/share/collection/${collectionId}${kuulaOptions}`;

export const unitTourUrls: Record<string, string> = {
  '201': kuulaTour('7dJsf'),
  '301': kuulaTour('7dJsP'),
  '401': kuulaTour('7dJsk'),
  '501': kuulaTour('7dJwl'),
  '601': kuulaTour('7dJwY'),
  '701': kuulaTour('7dJwk'),
  '801': kuulaTour('7dJwv'),
  '901': kuulaTour('7dJw9'),
  '1001': kuulaTour('7dJwF'),
  '1101': kuulaTour('7dJwX'),
  '1201': kuulaTour('7dJwc'),
  '1301': kuulaTour('7dJwK'),
  '1401': kuulaTour('7dJwZ'),
  '1501': kuulaTour('7dJwb'),
  '202': kuulaTour('7dJwS'),
  '302': kuulaTour('7dJwB'),
  '402': kuulaTour('7dJ25'),
  '502': kuulaTour('7dJ2L'),
  '602': kuulaTour('7dJ2m'),
  '702': kuulaTour('7dJ2p'),
  '802': kuulaTour('7dJ20'),
  '902': kuulaTour('7dJ2G'),
  '1002': kuulaTour('7dJ2f'),
  '1102': kuulaTour('7dJ2l'),
  '203': kuulaTour('7dJ2v'),
  '303': kuulaTour('7dJ2z'),
  '403': kuulaTour('7dJ2B'),
  '503': kuulaTour('7dJ2r'),
  '603': kuulaTour('7dJ2t'),
  '703': kuulaTour('7dJ34'),
  '803': kuulaTour('7dJ37'),
  '903': kuulaTour('7dJ35'),
  '1003': kuulaTour('7dJ3h'),
  '1103': kuulaTour('7dJ3L'),
  '1202': kuulaTour('7dXNX'),
  '1302': kuulaTour('7dX5N'),
  '1203': kuulaTour('7dX5Y'),
  '1303': kuulaTour('7dX5q'),
  '1402': kuulaTour('7dX5F'),
  '1601': kuulaTour('7dX5K'),
  '1502': kuulaTour('7dXpt'),
  '1403': kuulaTour('7dDpv'),
  '1503': kuulaTour('7dD0m'),
  '1603': kuulaTour('7dD36'),
};

// Retire the outdated 1602 collection even if a managed listing still links to it.
const retiredKuulaCollections = new Set(['7dX0x']);

export function isPublishableTourTarget(target?: string | null): target is string {
  if (!target) return false;
  try {
    const url = new URL(target);
    const collection = url.pathname.match(/^\/share\/collection\/([^/]+)/)?.[1];
    if (['kuula.co', 'www.kuula.co'].includes(url.hostname) && collection) {
      return !retiredKuulaCollections.has(decodeURIComponent(collection));
    }
  } catch {
    // Existing internal tour targets can be relative paths.
  }
  return true;
}
