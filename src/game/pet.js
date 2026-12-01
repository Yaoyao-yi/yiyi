// 宠物：一份数据（pet.json）+ 每姿态一张图，负责"画在锚点上"
export async function loadPet(jsonUrl, baseDir) {
  const res = await fetch(jsonUrl);
  if (!res.ok) throw new Error(`读不到 ${jsonUrl}：HTTP ${res.status}`);
  const data = await res.json();

  const images = {};
  await Promise.all(
    Object.entries(data.poses).map(async ([key, pose]) => {
      const img = new Image();
      img.src = baseDir + pose.file;
      await img.decode();
      images[key] = img;
    }),
  );

  return new Pet(data, images);
}

export class Pet {
  constructor(data, images) {
    this.data = data;
    this.images = images;
    // 位置由 Game 定（出生点、换场景落点都归它管）。
    // 这里不设默认坐标：设了就等于替 Game 做了主，而且换场景时会把猫留在原地。
    this.pose = 'base';
    this.facing = 1;
    this.bobY = 0; // 走路上下律动，由 game 每帧写入
  }

  /** 基准姿态：比例修正都以它为参照 */
  get refPose() {
    return this.data.poses[this.data.reference || 'base'];
  }

  /** baseScale = 把基准姿态画成多少倍；每张图再乘自己的比例修正 */
  draw(ctx, baseScale) {
    const pose = this.data.poses[this.pose];
    if (!pose) throw new Error(`没有这个姿态：${this.pose}`);
    const img = this.images[this.pose];
    const s = baseScale * pose.scale;

    ctx.save();
    ctx.translate(this.x, this.y + this.bobY);
    // 背面姿态不做左右翻转，翻了会看到反的项圈扣
    if (this.pose !== 'back' && this.facing < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -pose.anchorX * s, -pose.anchorY * s, pose.w * s, pose.h * s);
    ctx.restore();
  }
}
