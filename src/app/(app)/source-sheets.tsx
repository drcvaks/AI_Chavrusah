import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { SourceSheetPanel } from '../../components/SourceSheetPanel';
import { useAuth } from '../../providers/AuthProvider';

export default function SourceSheets() {
 const { session } = useAuth();
 const [active, setActive] = useState(false), [epoch, setEpoch] = useState(0);
 useFocusEffect(useCallback(() => { setActive(true); setEpoch(n => n + 1); return () => setActive(false); }, []));
 return session ? <SourceSheetPanel key={session.user.id} visible={active} embedded docked={false} accessEpoch={epoch} pending={[]} onAdded={() => {}} onClose={() => router.back()} /> : null;
}
