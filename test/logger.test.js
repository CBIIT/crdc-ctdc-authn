const logger = require('../logger');

describe('logNihCadrFields user_org', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    const affiliation = {
        org_roles: [{ organizations: [{ org_name: 'Fallback University' }] }],
    };

    test.each([
        {
            description: 'prefers the full researcher_role value with surrounding whitespace trimmed',
            userInfo: {
                researcher_role: '  pi@university of california, san diego  ',
                linked_era_role_affiliation: affiliation,
            },
            expected: 'pi@university of california, san diego',
        },
        {
            description: 'uses affiliation when researcher_role is missing',
            userInfo: { linked_era_role_affiliation: affiliation },
            expected: 'Fallback University',
        },
        {
            description: 'uses affiliation when researcher_role is blank',
            userInfo: {
                researcher_role: '   ',
                linked_era_role_affiliation: affiliation,
            },
            expected: 'Fallback University',
        },
        {
            description: 'retains the missing-data message when neither source is available',
            userInfo: {},
            expected: 'Expected from RAS but not provided.',
        },
    ])('$description', ({ userInfo, expected }) => {
        const logSpy = jest.spyOn(logger, 'log').mockImplementation(() => logger);

        logger.logNihCadrFields('user_login', {
            idp: 'RAS',
            userInfo,
        });

        expect(logSpy).toHaveBeenCalledTimes(1);
        expect(logSpy).toHaveBeenCalledWith(expect.objectContaining({ user_org: expected }));
    });
});
