import {
  getOrbivaDealOwnerOptions,
  ORBIVA_STANDARD_ADMIN_ROLE_UNIVERSAL_IDENTIFIER,
} from '@/orbiva/leads-bar/utils/getOrbivaDealOwnerOptions';

const OWNER_ROLE = 'ad116bf8-9e61-4cc6-9a3b-6b92fdd6ec4f';

const members = [
  { id: 'elis', name: { firstName: 'Elis', lastName: '' }, userEmail: 'elis@example.test' },
  { id: 'no-name', name: { firstName: '', lastName: '' }, userEmail: 'carla@example.test' },
  { id: 'support', name: { firstName: '', lastName: '' }, userEmail: 'suporte@agency.test' },
];

describe('getOrbivaDealOwnerOptions', () => {
  it('leaves the support user (Admin only) out and names people readably', () => {
    expect(
      getOrbivaDealOwnerOptions(members, {
        elis: [OWNER_ROLE],
        'no-name': ['vendedor'],
        support: [ORBIVA_STANDARD_ADMIN_ROLE_UNIVERSAL_IDENTIFIER],
      }),
    ).toEqual([
      { id: 'elis', label: 'Elis' },
      { id: 'no-name', label: 'carla@example.test' },
    ]);
  });

  it('keeps everybody while the roles are unknown', () => {
    expect(getOrbivaDealOwnerOptions(members, null)).toHaveLength(3);
  });

  it('keeps everybody when all members are Admins', () => {
    const admins = Object.fromEntries(
      members.map((member) => [
        member.id,
        [ORBIVA_STANDARD_ADMIN_ROLE_UNIVERSAL_IDENTIFIER],
      ]),
    );

    expect(getOrbivaDealOwnerOptions(members, admins)).toHaveLength(3);
  });
});
