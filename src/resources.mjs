export const RESOURCES = Object.freeze({
  personal_note: Object.freeze({
    service: 'notes',
    prefix: '/api/notes',
    methods: Object.freeze(['GET', 'PUT', 'DELETE'])
  }),
  class_notice: Object.freeze({
    service: 'notices',
    prefix: '/api/notices',
    methods: Object.freeze(['GET'])
  }),
  instructor_material: Object.freeze({
    service: 'instructor',
    prefix: '/api/instructor',
    methods: Object.freeze([])
  })
});

export function classifyResource(path) {
  if (typeof path !== 'string') return null;

  for (const [resourceId, resource] of Object.entries(RESOURCES)) {
    const prefix = resource.prefix + '/';

    if (!path.startsWith(prefix)) continue;

    const id = path.slice(prefix.length);

    if (!id || /[\/\\?#%\s]/u.test(id)) continue;
    if (['.', '..', 'export'].includes(id.toLowerCase())) continue;

    return {
      resourceId,
      service: resource.service,
      id,
      route: resource.prefix + '/:id'
    };
  }

  return null;
}
