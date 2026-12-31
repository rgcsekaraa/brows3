import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import HomePage from '@/app/page';
import ProfileDialog from '@/components/profile/ProfileDialog';
import { profileApi, type Profile } from '@/lib/tauri';
import { useProfileStore } from '@/store/profileStore';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams('view=discovery') }));
vi.mock('@/hooks/useBuckets', () => ({ invalidateBucketCache: vi.fn(), useBuckets: () => ({ buckets: [], isLoading: false, refresh: vi.fn() }) }));
vi.mock('@/lib/tauri', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/tauri')>(),
  profileApi: {
    discoverLocalProfiles: vi.fn().mockResolvedValue([]),
    checkAwsEnvironment: vi.fn().mockResolvedValue({ has_access_key: false, has_secret_key: false, has_session_token: false }),
    addProfile: vi.fn(async (profile: Profile) => ({ ...profile, id: 'public' })),
    setActiveProfile: vi.fn().mockResolvedValue(undefined),
  },
}));

beforeEach(() => useProfileStore.setState({ activeProfileId: null, profiles: [] }));

test('creates an anonymous profile without credential fields', async () => {
  render(<ProfileDialog open onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Create New Profile' }));
  fireEvent.change(screen.getByRole('textbox', { name: /Profile Name/ }), { target: { value: 'Open-Meteo' } });
  fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
  fireEvent.click(screen.getByRole('option', { name: 'Anonymous (Public Buckets)' }));

  expect(screen.queryByLabelText('Access Key ID')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Test Connection' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Connect Account' }));

  await waitFor(() => expect(profileApi.addProfile).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Open-Meteo', credential_type: { type: 'Anonymous' } })
  ));
});

test('bucket discovery explains direct access for anonymous profiles', () => {
  useProfileStore.setState({ activeProfileId: 'public', profiles: [
    { id: 'public', name: 'Open-Meteo', credential_type: { type: 'Anonymous' }, is_default: true },
  ] });
  render(<HomePage />);
  expect(screen.getByText('Anonymous access cannot list buckets')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Create bucket' })).toBeNull();
});
