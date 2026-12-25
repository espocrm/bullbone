
import Templator from '../../src/bull.templator.js';

describe('Templator', () => {
    let templator;
    let layouter;
	let loader;

	let defaultTemplate	= 'test';

	beforeEach(() => {
		loader = {
			load: {},
		};

		spyOn(loader, 'load').and.callFake((type, name, callback) => {
			if (type === 'template') {
				callback(defaultTemplate)
			}
			if (type === 'layoutTemplate') {
				callback("<%= (typeof some !== 'undefined') ? some : '' %>");
			}
		});

		layouter = {};

		templator = new Templator({
			loader: loader,
			layouter: layouter,
		});

	});

	it ('should load template if is not loaded', () => {
		templator.getTemplate('test', null, () => {});

		expect(loader.load.calls.first().args[0]).toBe('template');
		expect(loader.load.calls.first().args[1]).toBe('test');
	});

	it ('should not load template if loaded', () => {
		templator.addTemplate('test', defaultTemplate);
		templator.getTemplate('test', null, () => {});

		expect(loader.load.calls.count()).toBe(0);
	});

	it ('should build template with injected data into layout', () => {
		spyOn(templator, '_buildTemplate').and.callThrough();

		let template;

		templator.compilable = false;
		templator.getTemplate('test', {
			name: 'someLayout',
			data: {some: 'test'},
			layout: {}
		}, t => {
			template = t;
		});

		expect(templator._buildTemplate.calls.first().args[0].some).toBe('test');
		expect(templator._buildTemplate.calls.first().args[1].some).toBe('test');
		expect(template).toBe('test');
	});

	it ('should build template from a function layout template', () => {
		const layoutTemplate = jasmine.createSpy('layoutTemplate').and.callFake(data => data.type + ':' + data.some);

		loader.load.and.callFake((type, name, callback) => callback(layoutTemplate));

		templator.compilable = false;

		const results = [];

		['one', 'two'].forEach(some => {
			templator.getTemplate(undefined, {
				data: {some: some},
				layout: {type: 'custom'},
			}, t => results.push(t));
		});

		expect(results).toEqual(['custom:one', 'custom:two']);
		expect(layoutTemplate.calls.count()).toBe(2);

		// The second call uses the cached function.
		expect(loader.load.calls.count()).toBe(1);
		expect(loader.load.calls.first().args.slice(0, 2)).toEqual(['layoutTemplate', 'custom']);
	});

	it ('should not compile a loaded template that is a function', () => {
		const compiled = () => 'test';

		loader.load.and.callFake((type, name, callback) => callback(compiled));
		spyOn(templator, 'compileTemplate');

		const results = [];

		templator.getTemplate('test', null, t => results.push(t));
		templator.getTemplate('test', null, t => results.push(t));

		expect(results).toEqual([compiled, compiled]);
		expect(templator.compileTemplate).not.toHaveBeenCalled();
		expect(loader.load.calls.count()).toBe(1);
	});
});
