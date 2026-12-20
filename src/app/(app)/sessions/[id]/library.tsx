import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../../../providers/AuthProvider';
import { LearningReader } from '../../../../components/LearningReader';
export default function SefariaSources(){const {id}=useLocalSearchParams<{id:string}>();const {session}=useAuth();return session?<LearningReader key={`${session.user.id}:${id}`} actorId={session.user.id} sessionId={id}/>:null;}
