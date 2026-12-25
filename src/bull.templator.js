
import _ from 'underscore';
import Handlebars from 'handlebars';

/**
 * @alias Bull.Templator
 */
class Templator {

    /**
     * @param {{
     *   loader?: import('bull.loader').default,
     * }|null} data
     */
    constructor(data) {
        data = data || {};

        this._templates = {};
        this._layoutTemplates = {};

        /**
         * @type {import('bull.loader').default|null}
         * @private
         */
        this._loader = data.loader || null;

        if ('compilable' in data) {
            this.compilable = data.compilable;
        }
    }

    compilable = true

    _templates = null
    _layoutTemplates = null

    addTemplate(name, template) {
        this._templates[name] = template;
    }

    /**
     * @param {string|undefined} name
     * @param {{
     *     layout?: Object,
     *     data?: Object.<string, *>
     * }|undefined} layoutOptions
     * @param callback
     */
    getTemplate(name, layoutOptions,  callback) {
        layoutOptions = layoutOptions || {};

        if (!layoutOptions.layout && !name) {
            throw new Error(`Can not get template. Not enough data passed.`);
        }

        /**
         * @return {boolean}
         */
        const tryCache = () => {
            if (!name || layoutOptions.layout) {
                return false;
            }

            const template = this._getCachedTemplate(name);

            if (!template) {
                return false;
            }

            callback(template);

            return true;
        }

        if (tryCache()) {
            return;
        }

        let then = (template) => {
            if (tryCache()) {
                // Prevents re-compiling when the same template was requested multiple times in parallel.
                return;
            }

            // A function is an already compiled template.
            if (this.compilable && typeof template !== 'function') {
                template = this.compileTemplate(template);
            }

            this._templates[name] = template;

            callback(template);
        };

        if (layoutOptions.layout) {
            this._buildTemplate(layoutOptions.layout, layoutOptions.data, then);

            return;
        }

        this._loader.load('template', name, then);
    }

    compileTemplate(template) {
        if (typeof Handlebars !== 'undefined') {
            return Handlebars.compile(template);
        }

        return template;
    }

    _getCachedTemplate(templateName) {
        if (templateName in this._templates) {
            return this._templates[templateName];
        }

        return false;
    }

    /**
     * @param {string} layoutType
     * @return {string | (function(): string) | boolean}
     * @private
     */
    _getCachedLayoutTemplate(layoutType) {
        if (layoutType in this._layoutTemplates) {
            return this._layoutTemplates[layoutType];
        }

        return false;
    }

    _cacheLayoutTemplate(layoutType, layoutTemplate) {
        this._layoutTemplates[layoutType] = layoutTemplate;
    }

    _buildTemplate(layoutDefs, data, callback) {
        let layoutType = layoutDefs.type || 'default';

        /**
         * @param {(function(...): string) | string} input
         */
        const proceed = input => {
            let injection = _.extend(layoutDefs, data || {});

            let func;

            if (typeof input === 'function') {
                func = input;
            } else {
                func = _.template(input);
            }

            callback(func(injection));
        };

        const cached = this._getCachedLayoutTemplate(layoutType);

        if (cached) {
            proceed(cached);

            return;
        }

        this._loader.load('layoutTemplate', layoutType, item => {
            this._cacheLayoutTemplate(layoutType, item);

            proceed(item);
        });
    }
}

export default Templator;
