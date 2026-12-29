Game.createBanners = function () {
  const { field, goal, banners } = Game.config;
  const group = new THREE.Group();
  const height = field.wallHeight - 0.08;
  const sideWidth = (field.halfLength * 2) / banners.length;
  const endStart = goal.halfWidth + goal.postRadius;
  const endWidth = field.halfWidth - endStart;
  const gap = 0.02;

  const materials = banners.map(function (banner) {
    const texture = Game.createLabelTexture(2048, 240, function (context) {
      context.fillStyle = banner.background;
      context.fillRect(0, 0, 2048, 240);
      context.fillStyle = banner.color;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = 'bold 176px "Segoe UI", Arial, sans-serif';
      context.fillText(banner.text, 1024, 124, 1920);
    });
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 });
  });

  function addBanner(index, width, x, z, turn) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.1, height),
      materials[index % materials.length]
    );
    mesh.position.set(x, field.wallHeight / 2, z);
    mesh.rotation.y = turn;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  [-1, 1].forEach(function (side) {
    banners.forEach(function (banner, index) {
      const along = -field.halfLength + sideWidth * (index + 0.5);
      addBanner(index, sideWidth, side * (field.halfWidth - gap), side * along, -side * Math.PI / 2);
    });

    const endCenter = endStart + endWidth / 2;
    const endZ = side * (field.halfLength - gap);
    const turn = side < 0 ? 0 : Math.PI;
    addBanner(0, endWidth, side * endCenter, endZ, turn);
    addBanner(banners.length - 1, endWidth, -side * endCenter, endZ, turn);
  });

  return group;
};
