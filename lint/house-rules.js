/**
 * House lint rules, loaded by oxlint through `jsPlugins` in vite.config.ts.
 */

/**
 * An object literal with 2 or more keys puts each key on its own line.
 *
 * The formatter keeps an object expanded once its first key is on its own
 * line, and then puts every key on its own line. So this only flags objects
 * whose first key shares the `{` line, and the fix is a line break after `{`.
 */
const objectKeysPerLine = {
    meta: {
        type: 'layout',
        fixable: 'whitespace',
        messages: {
            split: "Put each of this object's {{count}} keys on its own line.",
        },
    },
    create(context) {
        const source = context.sourceCode;
        const line = (index) => source.getLocFromIndex(index).line;

        return {
            ObjectExpression(node) {
                const keys = node.properties.filter(
                    (prop) => prop.type === 'Property',
                );
                const brace = node.range[0];

                if (
                    keys.length < 2 ||
                    line(brace) !== line(node.properties[0].range[0])
                ) {
                    return;
                }

                context.report({
                    node,
                    messageId: 'split',
                    data: { count: String(keys.length) },
                    fix: (fixer) =>
                        fixer.insertTextAfterRange([brace, brace + 1], '\n'),
                });
            },
        };
    },
};

export default {
    meta: { name: 'house' },
    rules: { 'object-keys-per-line': objectKeysPerLine },
};
