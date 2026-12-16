export function canvasMesh(T, canvas, width, height) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material)
  // En una diagonal el rayo puede quedar entre los dos triángulos del botón.
  const fallback = new T.Ray(),
    inverse = new T.Matrix4(),
    point = new T.Vector3()
  const base = mesh.raycast
  mesh.raycast = function (ray, hits) {
    const count = hits.length
    base.call(this, ray, hits)
    if (count !== hits.length) return
    fallback.copy(ray.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
    if (fallback.direction.z >= -1e-7 || fallback.origin.z < 0) return
    fallback.at(-fallback.origin.z / fallback.direction.z, point)
    const size = this.geometry.parameters
    const u = point.x / size.width + 0.5,
      v = point.y / size.height + 0.5
    if (!(u >= 0 && v >= 0 && u <= 1 && v <= 1)) return
    point.applyMatrix4(this.matrixWorld)
    const distance = point.distanceTo(ray.ray.origin)
    if (distance >= ray.near && distance <= ray.far)
      hits.push({
        point: point.clone(),
        distance,
        uv: new T.Vector2(u, v),
        object: this,
      })
  }
  return mesh
}
