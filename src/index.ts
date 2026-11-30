/* eslint-disable @typescript-eslint/no-explicit-any */
// TypeScript port of object-path 0.11.8. Behavior is intentionally identical, including quirks
// (see .kiro/specs/object-path/design.md). Do not "improve" logic here.

export type Key = string | number;
export type Path = Key | Key[];

export interface Options {
  /** Also read, write and delete inherited properties (guarded against prototype pollution). */
  includeInheritedProps?: boolean;
}

export interface BoundObjectPath {
  has(path: Path): boolean;
  ensureExists<V = any>(path: Path, value: V): any;
  set<V = any>(path: Path, value: V, doNotReplace?: boolean): any;
  insert<V = any>(path: Path, value: V, at?: number): void;
  empty(path: Path): any;
  push(path: Path, ...values: any[]): void;
  coalesce<D = undefined>(paths: Path[], defaultValue?: D): any;
  get<D = undefined>(path: Path, defaultValue?: D): any;
  del(path: Path): any;
}

export interface ObjectPath {
  (obj: any): BoundObjectPath;
  has(obj: any, path: Path): boolean;
  ensureExists<V = any>(obj: any, path: Path, value: V): any;
  set<V = any>(obj: any, path: Path, value: V, doNotReplace?: boolean): any;
  insert<V = any>(obj: any, path: Path, value: V, at?: number): void;
  empty(obj: any, path: Path): any;
  push(obj: any, path: Path, ...values: any[]): void;
  coalesce<D = undefined>(obj: any, paths: Path[], defaultValue?: D): any;
  get<D = undefined>(obj: any, path: Path, defaultValue?: D): any;
  del(obj: any, path: Path): any;
  create(options?: Options): ObjectPath;
  withInheritedProps: ObjectPath;
}

const toStr = Object.prototype.toString;

function hasOwnProperty(obj: any, prop: any): boolean {
  if (obj == null) {
    return false;
  }
  // to handle objects with null prototypes (too edge case?)
  return Object.prototype.hasOwnProperty.call(obj, prop);
}

function isEmpty(value: any): boolean {
  if (!value) {
    return true;
  }
  if (isArray(value) && value.length === 0) {
    return true;
  } else if (typeof value !== 'string') {
    for (const i in value) {
      if (hasOwnProperty(value, i)) {
        return false;
      }
    }
    return true;
  }
  return false;
}

function toString(type: any): string {
  return toStr.call(type);
}

function isObject(obj: any): boolean {
  return typeof obj === 'object' && toString(obj) === '[object Object]';
}

const isArray: (obj: any) => obj is any[] = Array.isArray;

function isBoolean(obj: any): boolean {
  return typeof obj === 'boolean' || toString(obj) === '[object Boolean]';
}

function getKey(key: any): any {
  const intKey = parseInt(key);
  if (intKey.toString() === key) {
    return intKey;
  }
  return key;
}

function factory(options?: Options): ObjectPath {
  options = options || {};

  const objectPath: any = function (obj: any) {
    return Object.keys(objectPath).reduce(function (proxy: any, prop: string) {
      if (prop === 'create') {
        return proxy;
      }

      if (typeof objectPath[prop] === 'function') {
        proxy[prop] = objectPath[prop].bind(objectPath, obj);
      }

      return proxy;
    }, {});
  };

  let hasShallowProperty: (obj: any, prop: any) => boolean;
  if (options.includeInheritedProps) {
    hasShallowProperty = function () {
      return true;
    };
  } else {
    hasShallowProperty = function (obj, prop) {
      return (typeof prop === 'number' && Array.isArray(obj)) || hasOwnProperty(obj, prop);
    };
  }

  function getShallowProperty(obj: any, prop: any): any {
    if (hasShallowProperty(obj, prop)) {
      return obj[prop];
    }
  }

  let getShallowPropertySafely: (obj: any, currentPath: any) => any;
  if (options.includeInheritedProps) {
    getShallowPropertySafely = function (obj, currentPath) {
      if (typeof currentPath !== 'string' && typeof currentPath !== 'number') {
        currentPath = String(currentPath);
      }
      const currentValue = getShallowProperty(obj, currentPath);
      if (
        currentPath === '__proto__' ||
        currentPath === 'prototype' ||
        (currentPath === 'constructor' && typeof currentValue === 'function')
      ) {
        throw new Error("For security reasons, object's magic properties cannot be set");
      }
      return currentValue;
    };
  } else {
    getShallowPropertySafely = function (obj, currentPath) {
      return getShallowProperty(obj, currentPath);
    };
  }

  function set(obj: any, path: any, value: any, doNotReplace?: any): any {
    if (typeof path === 'number') {
      path = [path];
    }
    if (!path || path.length === 0) {
      return obj;
    }
    if (typeof path === 'string') {
      return set(obj, path.split('.').map(getKey), value, doNotReplace);
    }
    const currentPath = path[0];
    const currentValue = getShallowPropertySafely(obj, currentPath);
    if (path.length === 1) {
      if (currentValue === void 0 || !doNotReplace) {
        obj[currentPath] = value;
      }
      return currentValue;
    }

    if (currentValue === void 0) {
      // check if we assume an array
      if (typeof path[1] === 'number') {
        obj[currentPath] = [];
      } else {
        obj[currentPath] = {};
      }
    }

    return set(obj[currentPath], path.slice(1), value, doNotReplace);
  }

  objectPath.has = function (obj: any, path: any): boolean {
    if (typeof path === 'number') {
      path = [path];
    } else if (typeof path === 'string') {
      path = path.split('.');
    }

    if (!path || path.length === 0) {
      return !!obj;
    }

    for (let i = 0; i < path.length; i++) {
      const j = getKey(path[i]);

      if (
        (typeof j === 'number' && isArray(obj) && j < obj.length) ||
        (options!.includeInheritedProps ? j in Object(obj) : hasOwnProperty(obj, j))
      ) {
        obj = obj[j];
      } else {
        return false;
      }
    }

    return true;
  };

  objectPath.ensureExists = function (obj: any, path: any, value: any) {
    return set(obj, path, value, true);
  };

  objectPath.set = function (obj: any, path: any, value: any, doNotReplace?: any) {
    return set(obj, path, value, doNotReplace);
  };

  objectPath.insert = function (obj: any, path: any, value: any, at?: any) {
    let arr = objectPath.get(obj, path);
    at = ~~at;
    if (!isArray(arr)) {
      arr = [];
      objectPath.set(obj, path, arr);
    }
    arr.splice(at, 0, value);
  };

  objectPath.empty = function (obj: any, path: any) {
    if (isEmpty(path)) {
      return void 0;
    }
    if (obj == null) {
      return void 0;
    }

    let value: any, i: string;
    if (!(value = objectPath.get(obj, path))) {
      return void 0;
    }

    if (typeof value === 'string') {
      return objectPath.set(obj, path, '');
    } else if (isBoolean(value)) {
      return objectPath.set(obj, path, false);
    } else if (typeof value === 'number') {
      return objectPath.set(obj, path, 0);
    } else if (isArray(value)) {
      value.length = 0;
    } else if (isObject(value)) {
      for (i in value) {
        if (hasShallowProperty(value, i)) {
          delete value[i];
        }
      }
    } else {
      return objectPath.set(obj, path, null);
    }
  };

  objectPath.push = function (obj: any, path: any /*, values */) {
    let arr = objectPath.get(obj, path);
    if (!isArray(arr)) {
      arr = [];
      objectPath.set(obj, path, arr);
    }

    // eslint-disable-next-line prefer-rest-params
    arr.push.apply(arr, Array.prototype.slice.call(arguments, 2));
  };

  objectPath.coalesce = function (obj: any, paths: any, defaultValue?: any) {
    let value: any;

    for (let i = 0, len = paths.length; i < len; i++) {
      if ((value = objectPath.get(obj, paths[i])) !== void 0) {
        return value;
      }
    }

    return defaultValue;
  };

  objectPath.get = function (obj: any, path: any, defaultValue?: any): any {
    if (typeof path === 'number') {
      path = [path];
    }
    if (!path || path.length === 0) {
      return obj;
    }
    if (obj == null) {
      return defaultValue;
    }
    if (typeof path === 'string') {
      return objectPath.get(obj, path.split('.'), defaultValue);
    }

    const currentPath = getKey(path[0]);
    const nextObj = getShallowPropertySafely(obj, currentPath);
    if (nextObj === void 0) {
      return defaultValue;
    }

    if (path.length === 1) {
      return nextObj;
    }

    return objectPath.get(obj[currentPath], path.slice(1), defaultValue);
  };

  objectPath.del = function del(obj: any, path: any): any {
    if (typeof path === 'number') {
      path = [path];
    }

    if (obj == null) {
      return obj;
    }

    if (isEmpty(path)) {
      return obj;
    }
    if (typeof path === 'string') {
      return objectPath.del(obj, path.split('.'));
    }

    const currentPath = getKey(path[0]);
    getShallowPropertySafely(obj, currentPath);
    if (!hasShallowProperty(obj, currentPath)) {
      return obj;
    }

    if (path.length === 1) {
      if (isArray(obj)) {
        obj.splice(currentPath, 1);
      } else {
        delete obj[currentPath];
      }
    } else {
      return objectPath.del(obj[currentPath], path.slice(1));
    }

    return obj;
  };

  return objectPath as ObjectPath;
}

const mod = factory();
mod.create = factory;
mod.withInheritedProps = factory({ includeInheritedProps: true });

export default mod;
