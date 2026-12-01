import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { Text, TextInput } from '../components/AppText';
import zipAreas from '../utils/demoZipAreas.json';

const demoLabel = 'Demo — Simulated Provider Data';

// Inclusive ranges of geographic ZIP areas from the U.S. Census 2026 ZCTA Gazetteer.
// https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2026.html
function hasZipArea(zip: string) {
  if (!/^[0-9]{5}$/.test(zip)) return false;
  const code = Number(zip);
  return zipAreas.some(([first, last]) => code >= first && code <= last);
}

const categories = [
  { label: 'Doctors', type: 'Primary care', name: 'Primary Care Clinic', careTeam: true },
  { label: 'Psychiatrists', type: 'Psychiatry', name: 'Psychiatry Clinic', careTeam: true },
  { label: 'Psychologists/Therapists', type: 'Psychology and therapy', name: 'Counseling Center', careTeam: true },
  { label: 'Specialists', type: 'Neurology and specialty care', name: 'Specialty Clinic', careTeam: true },
  { label: 'Caregiver Support Groups', type: 'Caregiver peer support', name: 'Caregiver Support Group', careTeam: false },
  { label: 'Respite Care', type: 'Caregiver respite services', name: 'Respite Program', careTeam: false },
] as const;
const radii = ['5', '10', '25', '50'] as const;
const locations = ['North', 'South', 'East', 'West', 'Central', 'Lakeside'];
type Category = typeof categories[number];
type Radius = typeof radii[number];
type Search = { zip: string; category: Category; radius: Radius };
type Listing = { name: string; type: string; location: string; phone: string; distance: string };

function getListings({ zip, category, radius }: Search): Listing[] {
  const miles = Number(radius);
  const count = miles === 5 ? 3 : miles === 10 ? 4 : 5;
  const offset = (Number(zip) + radii.indexOf(radius) + categories.indexOf(category)) % locations.length;
  return Array.from({ length: count }, (_, index) => {
    const location = locations[(offset + index) % locations.length];
    return {
      name: 'Fictional ' + location + ' ' + category.name,
      type: category.type,
      location: 'Sample service area near ZIP ' + zip,
      phone: '(202) 555-01' + String(10 + ((offset + index) % locations.length)),
      distance: (miles * (index + 1) / (count + 1)).toFixed(1),
    };
  });
}

export default function FindSupportDemo({ onPreviewChange }: { onPreviewChange: () => void }) {
  const [zip, setZip] = useState('');
  const [category, setCategory] = useState<Category>(categories[0]);
  const [radius, setRadius] = useState<Radius>('10');
  const [open, setOpen] = useState<'category' | 'radius'>();
  const [search, setSearch] = useState<Search>();
  const [preview, setPreview] = useState<Listing>();
  const [error, setError] = useState('');

  function submit() {
    Keyboard.dismiss();
    setOpen(undefined);
    if (!hasZipArea(zip)) {
      setSearch(undefined);
      setError(/^[0-9]{5}$/.test(zip)
        ? 'This ZIP is not in the offline demo list. Try a geographic US ZIP code.'
        : 'Enter a five-digit US ZIP code.');
      return;
    }
    setError('');
    setSearch({ zip, category, radius });
  }

  return <>
    <Text style={styles.banner}>{demoLabel}</Text>
    {preview ? <>
      <Text accessibilityRole="header" style={styles.title}>Care Team Preview</Text>
      <ListingFields listing={preview} />
      <Text style={styles.body}>Preview only. Fictional listings cannot be saved to Care Team.</Text>
      <Button label="Back to demo results" onPress={() => { setPreview(undefined); onPreviewChange(); }} />
    </> : <>
      <Text style={styles.body}>Practice a search with fictional listings. Use the official directories below to find real services.</Text>
      <View style={styles.panel}>
        <Text style={styles.title}>ZIP Code</Text>
        <TextInput accessibilityLabel="ZIP Code" placeholder="e.g. 10001" placeholderTextColor="#675878"
          value={zip} onChangeText={(value) => { setZip(value); setError(''); }}
          keyboardType="number-pad" maxLength={5} style={styles.input} />
        <Dropdown label="Support Category" value={category.label} expanded={open === 'category'}
          onToggle={() => { Keyboard.dismiss(); setOpen(open === 'category' ? undefined : 'category'); }}
          options={categories.map((item) => item.label)}
          onSelect={(value) => { setCategory(categories.find((item) => item.label === value) ?? categories[0]); setOpen(undefined); }} />
        <Dropdown label="Search Radius" value={radius + ' miles'} expanded={open === 'radius'}
          onToggle={() => { Keyboard.dismiss(); setOpen(open === 'radius' ? undefined : 'radius'); }}
          options={radii.map((item) => item + ' miles')}
          onSelect={(value) => { setRadius(radii.find((item) => item + ' miles' === value) ?? '10'); setOpen(undefined); }} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Button label="Search demo listings" onPress={submit} primary />
      </View>
      {search && <>
        <Text accessibilityRole="header" style={styles.title}>Demo results</Text>
        <Text style={styles.banner}>{demoLabel}</Text>
        <Text style={styles.body}>{search.zip} · {search.category.label} · {search.radius} miles</Text>
        {getListings(search).map((listing) => <View key={listing.name} style={styles.panel}>
          <ListingFields listing={listing} />
          {search.category.careTeam && <Button label={'Preview for Care Team · ' + listing.name}
            onPress={() => { setPreview(listing); onPreviewChange(); }} />}
        </View>)}
      </>}
    </>}
  </>;
}

function ListingFields({ listing }: { listing: Listing }) {
  return <>
    <Text style={styles.title}>{listing.name}</Text>
    <Text style={styles.body}>{listing.type}</Text>
    <Text style={styles.body}>{listing.location}</Text>
    <Text style={styles.body}>Sample phone {listing.phone}</Text>
    <Text style={styles.body}>{listing.distance} miles · simulated distance</Text>
  </>;
}

function Dropdown({ label, value, expanded, onToggle, options, onSelect }: {
  label: string; value: string; expanded: boolean; onToggle: () => void;
  options: readonly string[]; onSelect: (option: string) => void;
}) {
  return <>
    <Text style={styles.title}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text: value }}
      accessibilityState={{ expanded }} onPress={onToggle} style={styles.control}>
      <Text style={styles.label}>{value} {expanded ? '▴' : '▾'}</Text>
    </Pressable>
    {expanded && options.map((option) => (
      <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: option === value }}
        onPress={() => onSelect(option)} style={[styles.control, option === value && styles.selected]}>
        <Text style={styles.label}>{option}</Text>
      </Pressable>
    ))}
  </>;
}

function Button({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.control, primary && styles.primary, pressed && styles.pressed]}>
    <Text style={[styles.label, primary && styles.primaryText]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  banner: { color: '#4b2a80', backgroundColor: '#ece1fa', borderRadius: 10, padding: 10, fontSize: 14, fontWeight: '800' },
  panel: { gap: 8, borderRadius: 15, borderWidth: 1, borderColor: '#e5ddf2', backgroundColor: '#f3effb', padding: 12 },
  title: { color: '#241d40', fontSize: 16, fontWeight: '800' },
  body: { color: '#433750', fontSize: 14, lineHeight: 20 },
  input: { minHeight: 45, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 1, borderColor: '#cab8e4', backgroundColor: '#fff', color: '#241d40', fontSize: 16 },
  control: { minHeight: 44, justifyContent: 'center', borderRadius: 10, borderWidth: 1,
    borderColor: '#cab8e4', backgroundColor: '#faf5ff', paddingHorizontal: 10, paddingVertical: 8 },
  selected: { backgroundColor: '#eae0f7' },
  primary: { backgroundColor: '#512e96', borderColor: '#512e96' },
  primaryText: { color: '#fff' },
  label: { color: '#512e96', fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  error: { color: '#8e2939', fontSize: 14 },
});
