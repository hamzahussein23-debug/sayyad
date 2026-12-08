import { initializeApp } from 'firebase/app';
import { getDatabase, ref, push, onChildAdded, onValue, limitToLast, query, off } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyATkacjcJ7OTHq2Sl-GRF64VIIDbVMj4uM',
  authDomain: 'sayyad-sudan.firebaseapp.com',
  databaseURL: 'https://sayyad-sudan-default-rtdb.firebaseio.com',
  projectId: 'sayyad-sudan',
};

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);

export interface LiveMessage {
  id: string;
  nickname: string;
  message: string;
  at: number;
}

const messagesRef = ref(rtdb, 'sayyad-chat');

export function subscribeMessages(
  onAdd: (m: LiveMessage) => void,
  onStatus: (connected: boolean) => void
): () => void {
  const q = query(messagesRef, limitToLast(50));
  onChildAdded(q, (snap) => {
    const v = snap.val();
    onAdd({
      id: snap.key ?? '',
      nickname: v.nickname ?? '',
      message: v.message ?? '',
      at: v.at ?? 0,
    });
  });

  const conn = ref(rtdb, '.info/connected');
  const unsubConn = onValue(
    conn,
    (snap) => onStatus(!!snap.val()),
    () => onStatus(false)
  );

  return () => {
    off(messagesRef);
    unsubConn();
  };
}

export async function sendMessage(nickname: string, message: string): Promise<boolean> {
  try {
    await push(messagesRef, { nickname, message, at: Date.now() });
    return true;
  } catch {
    return false;
  }
}
