import md5 from 'md5';
import { KJUR, hextob64 } from 'jsrsasign';

const HashMap = {
  SHA256withRSA: 'SHA256withRSA',
  SHA1withRSA: 'SHA1withRSA',
};

const PEM_BEGIN_PRIVATE = '-----BEGIN PRIVATE KEY-----\n';
const PEM_END_PRIVATE = '\n-----END PRIVATE KEY-----';
const PEM_BEGIN_PUBLIC = '-----BEGIN PUBLIC KEY-----\n';
const PEM_END_PUBLIC = '\n-----END PUBLIC KEY-----';

function sortParams(params) {
  return Object.keys(params)
    .sort()
    .filter(item => params[item])
    .map(item => `${item}=${params[item]}`)
    .join('&');
}

function formatKey(key, keyType) {
  if (keyType === 'private') {
    if (!key.startsWith(PEM_BEGIN_PRIVATE)) {
      key = PEM_BEGIN_PRIVATE + key;
    }
    if (!key.endsWith(PEM_END_PRIVATE)) {
      key = key + PEM_END_PRIVATE;
    }
  } else {
    if (!key.startsWith(PEM_BEGIN_PUBLIC)) {
      key = PEM_BEGIN_PUBLIC + key;
    }
    if (!key.endsWith(PEM_END_PUBLIC)) {
      key = key + PEM_END_PUBLIC;
    }
  }
  return key;
}

function rsaSign(content, privateKey, hash) {
  const _privateKey = formatKey(privateKey, 'private');

  const signature = new KJUR.crypto.Signature({
    alg: hash,
    prvkeypem: _privateKey,
  });

  signature.updateString(content);
  const signData = signature.sign();

  return hextob64(signData);
}

function sign(params, privateKey) {
  let parseStr = sortParams(params);

  parseStr = md5(parseStr).toUpperCase();

  const str = rsaSign(parseStr, privateKey, HashMap.SHA1withRSA);

  return str;
}

export const generateSignature = (requestBody, privateKey) => {
  const generatedSignature = sign(requestBody, privateKey);
  return { signature: generatedSignature };
};
