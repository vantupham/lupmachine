/**
 * Lưới 14×14 điểm ảnh của từng con vật ở trang chủ: mỗi ô là màu trung bình của vùng 10×10
 * tương ứng trong ảnh mịn (HippoPhoto.tsx, ElephantPhoto.tsx…), lấy mẫu bằng canvas của trình duyệt.
 * Sửa hình vẽ thì phải lấy mẫu lại, để ảnh mịn và lưới vẫn khớp nhau khi chuyển cảnh.
 */

export const ANIMAL_IDS = ['hippo', 'elephant', 'rabbit', 'cat', 'panda'] as const;
export type AnimalId = (typeof ANIMAL_IDS)[number];

export const ANIMAL_PIXELS: Readonly<Record<AnimalId, readonly (readonly string[])[]>> = {
  // hà mã
  hippo: [
    ['#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6', '#d0ebf6'],
    ['#d3ecf7', '#d3ecf7', '#d2ebf6', '#aab4ca', '#becfe0', '#d3ecf7', '#d3ecf7', '#d3ecf7', '#d3ecf7', '#becfe0', '#aeb3be', '#f8e19a', '#e3e7cd', '#d3ecf7'],
    ['#d5edf7', '#d5edf7', '#bccbdc', '#a37a9a', '#917f9f', '#bcc7db', '#aeb2cc', '#adb1cb', '#bac5d9', '#907e9e', '#a37a9a', '#dcc189', '#efe5b5', '#d5edf7'],
    ['#d8eef8', '#d8eef8', '#cadce9', '#a986a5', '#9988ad', '#9689b0', '#968ab0', '#9387ad', '#8e82a8', '#907fa4', '#a683a2', '#d3d9d3', '#daedf2', '#d8eef8'],
    ['#dbeff8', '#dbeff8', '#d1e1ed', '#9589af', '#c7c0d4', '#bfb8cc', '#9e91b7', '#998cb2', '#b8b1c5', '#c3bdd0', '#897ea3', '#cfdfec', '#dbeff8', '#dbeff8'],
    ['#ddf0f8', '#ddf0f8', '#b4b7cf', '#9285ab', '#a6a3b0', '#666173', '#9f92b8', '#998cb3', '#595467', '#afacb8', '#85799f', '#aeb1c9', '#ddf0f8', '#ddf0f8'],
    ['#e0f1f9', '#e0f1f9', '#afafc8', '#8f83a9', '#a89cbd', '#b5aac8', '#b4a8c8', '#b2a5c6', '#b0a4c3', '#a094b6', '#84789e', '#a8a9c2', '#e0f1f9', '#e0f1f9'],
    ['#e2f3f9', '#e2f3f9', '#c6c7db', '#bfb3d0', '#c9bed8', '#cdc2dc', '#cfc3dd', '#cdc1db', '#c8bdd8', '#c4b8d4', '#b9adcb', '#c2c3d8', '#e2f3f9', '#e2f3f9'],
    ['#e5f4fa', '#d8dfec', '#c0b4d1', '#c5bad5', '#807592', '#837995', '#d2c7e0', '#cfc4dd', '#817693', '#7d7290', '#bfb4d1', '#baaecc', '#d6ddeb', '#e5f4fa'],
    ['#e7f5fa', '#cdccdf', '#c7adc8', '#cbb1cc', '#c2b6d2', '#c4b9d4', '#c9bdd8', '#c7bcd7', '#c1b6d2', '#bdb1ce', '#c7adc8', '#c3a8c5', '#cac9dd', '#e7f5fa'],
    ['#e7f5fa', '#d7e2ee', '#c3aac6', '#c4aac6', '#bcb0ce', '#bab2d0', '#bbb3d0', '#beb2cf', '#bcb0ce', '#b9adcb', '#bda8c5', '#bea6c3', '#dee5ef', '#eaf6fb'],
    ['#5dacd2', '#56a8d0', '#6eabd0', '#7fa5ca', '#71a7cd', '#58a8d0', '#58a8d0', '#72a7cd', '#80a6cb', '#6ba7cd', '#57a8d0', '#5dabd2', '#8bc3de', '#99cae2'],
    ['#4f9dc7', '#64abcf', '#55a1c9', '#4698c3', '#4698c3', '#55a1ca', '#64abd0', '#5ba5cc', '#4698c3', '#499ac5', '#64aacf', '#61a9ce', '#4698c3', '#4698c3'],
    ['#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6', '#3787b6'],
  ],
  // voi
  elephant: [
    ['#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa', '#ffdaaa'],
    ['#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae', '#ffdcae'],
    ['#ffdeb2', '#f8d9b1', '#d6c4af', '#e1cbb0', '#ffdeb2', '#dacab5', '#b9b8ba', '#b7b7b9', '#d9c8b4', '#ffdeb2', '#e1cbb0', '#d6c4af', '#f8d9b1', '#ffdeb2'],
    ['#f1d6b4', '#959cac', '#8794ab', '#8794ab', '#a5aab5', '#a2adc0', '#a7b2c5', '#a4b0c2', '#9ca8bb', '#a2a7b2', '#8794ab', '#8794ab', '#959cac', '#f1d6b4'],
    ['#b1afb0', '#8b95ab', '#c1a0b0', '#bda0b0', '#9ba7bb', '#9099aa', '#afbacb', '#aab5c7', '#8a93a6', '#94a0b5', '#bc9fb0', '#c1a0b0', '#8b95ab', '#b1afb0'],
    ['#909aac', '#ab9bae', '#d6a4b2', '#c4a3b3', '#9aa6ba', '#676b7c', '#a6b1c3', '#a3aec0', '#646879', '#93a0b4', '#c2a1b1', '#d6a4b2', '#aa9bae', '#909aac'],
    ['#8a96ac', '#b59daf', '#d6a4b2', '#c7a3b2', '#96a2b6', '#9da9bd', '#a1adc0', '#9fabbe', '#99a5b9', '#909cb1', '#c6a1b1', '#d6a4b2', '#b59daf', '#8a96ac'],
    ['#a0a5b1', '#a59aae', '#d6a4b2', '#d5a4b2', '#979cb1', '#95a1b5', '#97a3b7', '#96a2b7', '#919db2', '#9298ad', '#d5a4b2', '#d6a4b2', '#a59aae', '#a0a6b1'],
    ['#d8cdc0', '#8894ab', '#b19caf', '#b19caf', '#969eaf', '#b8bdc5', '#94a0b5', '#94a0b5', '#b6bbc4', '#959dae', '#b19caf', '#b19caf', '#8894ab', '#d8cdc0'],
    ['#ffebce', '#d5ccc2', '#a6abb4', '#b1b3b8', '#efdfca', '#f8eedf', '#95a1b6', '#a4abb9', '#f9efdf', '#efdfc9', '#b1b3b8', '#a6abb4', '#d5ccc2', '#ffebce'],
    ['#ffecd2', '#ffecd2', '#ffecd2', '#ffecd2', '#ffecd2', '#fbedd8', '#96a2b7', '#b0b5be', '#fff0d9', '#ffecd2', '#ffecd2', '#ffecd2', '#ffecd2', '#ffecd2'],
    ['#efd5aa', '#efd5aa', '#efd5aa', '#efd5aa', '#efd5aa', '#ebd3a9', '#95a1b5', '#a7adb7', '#efd5aa', '#efd5aa', '#efd5aa', '#efd5aa', '#efd5aa', '#efd5aa'],
    ['#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#a4a4a4', '#95a1b6', '#c9ad79', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a'],
    ['#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#c9ad79', '#aca69b', '#d1af70', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a', '#d6b06a'],
  ],
  // thỏ
  rabbit: [
    ['#d4eef9', '#d4eef9', '#d4eef9', '#d4eff9', '#c5b9a8', '#c5baa8', '#d4eef9', '#d4eff9', '#c5b9a8', '#c5baa8', '#d4eef9', '#d4eff9', '#d4eef9', '#d4eef9'],
    ['#d6effa', '#d6effa', '#d6effa', '#d4e9f0', '#c7987e', '#c7987e', '#d4e9f0', '#d4e9f0', '#c7987e', '#c7987e', '#d4e9f0', '#d6effa', '#d6effa', '#d6effa'],
    ['#d9f0fa', '#d9f0fa', '#d9f0fa', '#d1d8d6', '#d7a196', '#d7a196', '#d1d8d6', '#d1d8d6', '#d7a196', '#d7a196', '#d1d8d6', '#d9f0fa', '#d9f0fa', '#d9f0fa'],
    ['#dbf1fb', '#dbf1fb', '#dbf1fb', '#d1d4cf', '#dba49c', '#dba39c', '#d1d4cf', '#d1d4cf', '#dba49c', '#dba39c', '#d1d4cf', '#dbf1fb', '#dbf1fb', '#dbf1fb'],
    ['#ddf2fb', '#ddf2fb', '#ddf2fb', '#d5dcda', '#d9a298', '#d9a298', '#d1d1c8', '#d1d1c8', '#d9a298', '#d8a298', '#d5dcda', '#ddf2fb', '#ddf2fb', '#ddf2fb'],
    ['#dff3fb', '#dff3fb', '#dff3fb', '#deeff5', '#c79c7e', '#c9a17e', '#c8a27b', '#c7a079', '#c69e7a', '#c59a7c', '#deeff5', '#dff3fb', '#dff3fb', '#dff3fb'],
    ['#e1f4fc', '#e1f4fc', '#e1f4fc', '#d0c4b3', '#c7a17a', '#cda881', '#d1ac85', '#cea982', '#c8a27b', '#c19a73', '#cdc1b0', '#e1f4fc', '#e1f4fc', '#e1f4fc'],
    ['#e4f5fc', '#e4f5fc', '#e1eff3', '#c29c76', '#8e745f', '#776a67', '#d5b089', '#d1ac85', '#645655', '#9b806b', '#bc956f', '#e1eff3', '#e4f5fc', '#e4f5fc'],
    ['#e6f6fd', '#e6f6fd', '#dee5e4', '#bf9871', '#ac8b6c', '#927966', '#dbbe9e', '#dabc9c', '#8f7663', '#a78667', '#b9916a', '#dee4e3', '#e6f6fd', '#e6f6fd'],
    ['#e8f7fd', '#e8f7fd', '#e6f3f7', '#b8936f', '#bb946e', '#ebd8c0', '#f1d0c6', '#f1d0c6', '#ead7bf', '#b79069', '#b38e6a', '#e6f3f7', '#e8f7fd', '#e8f7fd'],
    ['#eaf8fe', '#eaf8fe', '#eaf7fd', '#c5baad', '#ac8661', '#e8d5be', '#f4e6d2', '#f4e6d2', '#e8d5bd', '#a9835e', '#c4b9ac', '#eaf7fd', '#eaf8fe', '#eaf8fe'],
    ['#a9d7a0', '#a9d7a0', '#a9d7a0', '#a9d7a0', '#9cba7b', '#a89d69', '#c6ac88', '#c5ab88', '#a79c67', '#9bba7a', '#a9d7a0', '#a9d7a0', '#a9d7a0', '#a9d7a0'],
    ['#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062'],
    ['#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062', '#7cc062'],
  ],
  // mèo
  cat: [
    ['#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6', '#e5ddf6'],
    ['#e6dff7', '#e6dff7', '#e6dff7', '#e4c3b9', '#e5d5e0', '#e6dff7', '#e6dff7', '#e6dff7', '#e6dff7', '#e5d5e0', '#e4c3b9', '#e6dff7', '#e6dff7', '#e6dff7'],
    ['#e7e0f7', '#e7e0f7', '#e7e0f7', '#e3a674', '#e39854', '#e6d0d3', '#e7e0f7', '#e7e0f7', '#e6d0d3', '#e39854', '#e3a674', '#e7e0f7', '#e7e0f7', '#e7e0f7'],
    ['#e9e2f8', '#e9e2f8', '#e9e2f7', '#e59c5c', '#f4bb97', '#e49751', '#e6c6b9', '#e6c6b9', '#e49751', '#f4bb97', '#e59c5c', '#e9e2f8', '#e9e2f8', '#e9e2f8'],
    ['#eae4f8', '#eae4f8', '#e9d8de', '#e89c59', '#f0ae71', '#dd9247', '#e09447', '#df9346', '#dc9045', '#eeab6e', '#e79c58', '#e9d8de', '#eae4f8', '#eae4f8'],
    ['#ebe5f9', '#ebe5f9', '#e8c7b6', '#e99d4d', '#eda555', '#dc9145', '#e1984b', '#e09649', '#da8e42', '#ea9f4f', '#e79847', '#e8c6b5', '#ebe5f9', '#ebe5f9'],
    ['#ede7f9', '#ede7f9', '#eab687', '#eca151', '#cba957', '#caa958', '#f4b162', '#f2ad5e', '#c8a654', '#c9a552', '#e89b4b', '#e8b283', '#ede7f9', '#ede7f9'],
    ['#eee9fa', '#eee9fa', '#e89f53', '#eba150', '#6e964f', '#6e9750', '#f3ae5f', '#f1ac5c', '#6e974f', '#6e964f', '#e89b4a', '#e5994d', '#eee9fa', '#eee9fa'],
    ['#f0ebfa', '#f0ebfa', '#e79d51', '#e99d4d', '#b2a352', '#b4a654', '#efa757', '#eea656', '#b3a453', '#b1a14f', '#e69847', '#e4984b', '#f0ebfa', '#f0ebfa'],
    ['#f1ecfb', '#f1ecfb', '#dba676', '#d68d42', '#df9a51', '#fadec0', '#f8d3c9', '#f8d3c9', '#faddbf', '#dd974e', '#d4893e', '#d9a373', '#f1ecfb', '#f1ecfb'],
    ['#f2eefb', '#f2eefb', '#e5d6d5', '#d59352', '#dc944c', '#f9dbbe', '#f9dcbe', '#f9dcbe', '#f9dbbd', '#db9249', '#d49050', '#e5d5d5', '#f2eefb', '#f2eefb'],
    ['#f4f0fc', '#f4f0fc', '#f4f0fc', '#f2e7ea', '#e9b486', '#e39548', '#e29140', '#e2913f', '#e29346', '#e8b384', '#f2e6ea', '#f4f0fc', '#f4f0fc', '#f4f0fc'],
    ['#c5b5e3', '#c5b5e3', '#c5b5e3', '#c5b5e3', '#c5b5e3', '#c4b3df', '#c2a6c6', '#c2a6c6', '#c4b3df', '#c5b5e3', '#c5b5e3', '#c5b5e3', '#c5b5e3', '#c5b5e3'],
    ['#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd', '#b9a6dd'],
  ],
  // gấu trúc
  panda: [
    ['#96c281', '#b3d6a0', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#d0eabe', '#b3d6a0', '#96c281'],
    ['#97c382', '#b5d7a2', '#d2ebc1', '#c6ddb6', '#d2eac1', '#d2ebc1', '#d2ebc1', '#d2ebc1', '#d2ebc1', '#d2eac1', '#c6ddb6', '#d2ebc1', '#b5d7a2', '#97c382'],
    ['#98c383', '#b6d7a4', '#747f6f', '#1f1f24', '#50564f', '#d4ebc4', '#d5ecc4', '#d5ecc4', '#d4ebc4', '#50564f', '#1f1f24', '#747f6f', '#b5d6a3', '#95c081'],
    ['#96c182', '#b6d7a5', '#383b3a', '#1f1f24', '#39393d', '#dce5d5', '#ecf2e8', '#ecf2e8', '#dbe5d5', '#39393d', '#1f1f24', '#383b3a', '#b6d7a5', '#96c182'],
    ['#96c183', '#b8d8a7', '#94a18d', '#717274', '#f1f1f1', '#fbfbfb', '#fbfbfb', '#fbfbfb', '#fbfbfb', '#f1f1f1', '#717274', '#95a28d', '#b9d9a8', '#99c486'],
    ['#9ac487', '#bbdaaa', '#ddedd2', '#efefef', '#808083', '#c2c2c3', '#fbfbfb', '#fbfbfb', '#c2c2c3', '#818183', '#eff0ef', '#ddedd2', '#bbdaaa', '#9ac487'],
    ['#9bc588', '#bcdaac', '#eaf1e5', '#bebebf', '#39393e', '#58585c', '#e6e6e6', '#e5e5e6', '#58585c', '#39393e', '#bebebf', '#eaf1e5', '#bcdaac', '#9bc588'],
    ['#9cc589', '#bedbae', '#eff3ec', '#e5e5e6', '#2d2d32', '#3a3a3e', '#bfbfc0', '#bfbfc0', '#3a3a3e', '#2d2d32', '#e5e5e6', '#eff3ec', '#bcdaad', '#99c387'],
    ['#9ac388', '#bedbaf', '#edf3e9', '#fbfbfb', '#c2c2c3', '#808083', '#cbcbcc', '#cbcbcc', '#808083', '#c2c2c3', '#fbfbfb', '#edf3e9', '#bedbaf', '#9ac388'],
    ['#9bc389', '#bfdbb1', '#e6f0de', '#fafafa', '#fbfbfb', '#fbfbfb', '#87878a', '#88888a', '#fbfbfb', '#fbfbfb', '#fafafa', '#e6f0de', '#c1ddb2', '#9ec68c'],
    ['#9fc68d', '#c3ddb4', '#e6f4dc', '#ebf1e6', '#fafafa', '#fbfbfb', '#cdcdce', '#cdcdce', '#fbfbfb', '#fafafa', '#ebf1e6', '#e6f4dc', '#c2ddb4', '#9fc68d'],
    ['#a0c78e', '#bed7b0', '#c3cebc', '#dce8d3', '#e9f2e2', '#f1f4ee', '#f4f5f3', '#f4f5f3', '#f0f4ee', '#e9f2e2', '#dce8d3', '#c3cebc', '#bed7b0', '#a0c78e'],
    ['#90aa84', '#272b2a', '#1f1f24', '#25252a', '#a1a89d', '#ebf6e2', '#ebf6e2', '#ebf6e2', '#ebf6e2', '#a0a89c', '#25252a', '#1f1f24', '#272b2a', '#90ab84'],
    ['#757c73', '#1f1f24', '#1f1f24', '#1f1f24', '#525554', '#edf7e5', '#edf7e5', '#edf7e5', '#edf7e5', '#525554', '#1f1f24', '#1f1f24', '#1f1f24', '#757c73'],
  ],
};
