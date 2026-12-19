import Home from '../components/home';
export default async function Page({ searchParams }: PageProps<'/'>) {
  const { tone } = await searchParams;
  const initialTone = tone === 'amber' || tone === 'rose' ? tone : 'cherry';
  return <Home key={initialTone} initialTone={initialTone} />;
}
