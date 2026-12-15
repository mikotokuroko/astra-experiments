// Offline verification using the same AVFoundation stack that opens the
// local movie in QuickTime. Run from the project root with the movie path
// and optional timestamps (in seconds) to inspect.
import Foundation
import AVFoundation
import CoreVideo
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

func failed(_ detail: String) -> Never {
  FileHandle.standardError.write(Data((detail + "\n").utf8))
  exit(1)
}
func codec(_ track: AVAssetTrack) -> String {
  let format = track.formatDescriptions[0] as! CMFormatDescription
  let number = CMFormatDescriptionGetMediaSubType(format)
  return String(decoding: [24, 16, 8, 0].map { UInt8((number >> $0) & 255) }, as: UTF8.self)
}
func scan(_ track: AVAssetTrack, _ settings: [String: Any]?, _ visit: (CMSampleBuffer) -> Void) throws {
  let reader = try AVAssetReader(asset: track.asset!)
  let output = AVAssetReaderTrackOutput(track: track, outputSettings: settings)
  output.alwaysCopiesSampleData = false
  reader.add(output)
  guard reader.startReading() else { failed("AVFoundation could not open " + track.mediaType.rawValue + " " + String(describing: reader.error)) }
  while let sample = output.copyNextSampleBuffer() { visit(sample) }
  guard reader.status == .completed else { failed("Track decoding failed " + String(describing: reader.error)) }
}
if CommandLine.arguments.count < 2 { failed("Pass a local movie path") }
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
guard let video = asset.tracks(withMediaType: .video).first,
      let audio = asset.tracks(withMediaType: .audio).first else { failed("Missing audio or video track") }
let duration = CMTimeGetSeconds(asset.duration)
for track in [video, audio] {
  let span = track.timeRange
  print(String(format: "%@ track %.3f–%.3f seconds", codec(track), span.start.seconds, span.end.seconds))
}
var times = [Double]()
let decode = CommandLine.arguments.contains("--decode")
let pixels: [String: Any] = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
var decoded = 0, dark = 0, repeated = 0, longest = 0
var lastGrid = [UInt8]()
try scan(video, decode ? pixels : nil) { sample in
  let pts = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sample))
  guard pts.isFinite, CMSampleBufferGetNumSamples(sample) > 0 else { return }
  times.append(pts)
  if !decode { return }
  guard let buffer = CMSampleBufferGetImageBuffer(sample),
        CVPixelBufferLockBaseAddress(buffer, .readOnly) == kCVReturnSuccess else { failed("Could not read decoded video buffer") }
  defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
  guard let data = CVPixelBufferGetBaseAddressOfPlane(buffer,0) else { failed("Missing luma plane") }
  let width = CVPixelBufferGetWidthOfPlane(buffer,0)
  let height = CVPixelBufferGetHeightOfPlane(buffer,0)
  let pitch = CVPixelBufferGetBytesPerRowOfPlane(buffer,0)
  var grid = [UInt8]()
  grid.reserveCapacity(40*22)
  // Look for entire black frames or long holds. This is a sparse luma
  // sample of each decoded picture, alongside the full-size still review.
  for y in 0..<22 {
    let row = pitch * ((2*y+1)*height/44)
    for x in 0..<40 {
      grid.append(data.load(fromByteOffset:row + (2*x+1)*width/80,as:UInt8.self))
    }
  }
  if grid.max()! < 22 { dark += 1 }
  repeated = grid == lastGrid ? repeated+1 : 0
  longest = max(longest, repeated)
  lastGrid = grid
  decoded += 1
}
if decode { print("Decoded pictures",decoded,"near-black samples",dark,"longest identical grid run after first",longest) }
times.sort()
if let t = times.first, let last = times.last {
  print(String(format: "Picture timestamps %.3f–%.3f seconds",t,last))
}
let intervals = zip(times.dropFirst(), times).map { ($0 - $1) * 1000.0 }.sorted()
guard !intervals.isEmpty && duration > 0 else { failed("Empty video") }
let dropped = intervals.filter { $0 > 85.0 }.count
print("Video", codec(video), video.naturalSize)
for i in 1..<times.count where times[i] - times[i-1] > 0.116 {
  print(String(format: "Long interval at %.3f s (%.1f ms)", times[i-1], (times[i]-times[i-1])*1000))
}
print(String(format:"%.3f seconds, %d samples, %.2f frames/s, p95 %.1f ms, max %.1f ms, %d intervals over 85 ms",
             duration, times.count, Double(times.count)/duration, intervals[Int(Double(intervals.count) * 0.95)], intervals.last!, dropped))
var audioStart = Double.infinity, audioEnd = 0.0
var peak = 0.0, energy = 0.0
var count = 0
let pcm: [String: Any] = [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16,
  AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false]
try scan(audio, pcm) { sample in
  let t = CMSampleBufferGetPresentationTimeStamp(sample).seconds
  audioStart = min(audioStart, t)
  audioEnd = max(audioEnd, t + CMSampleBufferGetDuration(sample).seconds)
  guard let block = CMSampleBufferGetDataBuffer(sample) else { return }
  var size = 0
  var pointer: UnsafeMutablePointer<Int8>?
  let result = CMBlockBufferGetDataPointer(block, atOffset: 0, lengthAtOffsetOut: &size, totalLengthOut: nil, dataPointerOut: &pointer)
  guard result == kCMBlockBufferNoErr, let bytes = pointer else { return }
  bytes.withMemoryRebound(to: Int16.self, capacity: size / 2) { values in
    for i in 0..<(size / 2) {
      let v = Double(values[i]) / 32768.0
      peak = max(peak, abs(v))
      energy += v*v
    }
    count += size/2
  }
}
let format = audio.formatDescriptions[0] as! CMAudioFormatDescription
let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(format)!.pointee
print(String(format: "Audio timestamps %.3f–%.3f seconds",audioStart,audioEnd))
print("Audio", codec(audio), Int(asbd.mSampleRate), "Hz", asbd.mChannelsPerFrame, "channels")
guard count > 0 && peak > 0.001 else { failed("Audio is silent") }
print(String(format:"%d decoded samples, %.2f dBFS peak, %.2f dBFS RMS", count, 20*log10(peak), 10*log10(energy / Double(count))))
let out = URL(fileURLWithPath: ".cache/qa/recording", isDirectory: true)
try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
if decode {
  guard decoded == times.count, decoded > 0, asbd.mChannelsPerFrame == 2 else { failed("Incomplete video or stereo track") }
  let summary: [String:Any] = [
    "seconds":duration, "width":Int(video.naturalSize.width), "height":Int(video.naturalSize.height),
    "video":codec(video), "decodedPictures":decoded, "fps":Double(decoded)/duration,
    "p95Ms":intervals[Int(Double(intervals.count)*0.95)], "maxMs":intervals.last!,
    "over85Ms":dropped, "darkGrids":dark, "longestRepeatedGrids":longest,
    "firstImage":times.first!, "lastImage":times.last!, "pictureEnd":video.timeRange.end.seconds,
    "sound":codec(audio), "channels":Int(asbd.mChannelsPerFrame), "sampleRate":asbd.mSampleRate,
    "decodedValues":count, "peakDBFS":20*log10(peak), "rmsDBFS":10*log10(energy/Double(count)),
    "soundStart":audioStart, "soundEnd":audioEnd
  ]
  let json = try JSONSerialization.data(withJSONObject:summary,options:[.prettyPrinted,.sortedKeys])
  try json.write(to:out.appendingPathComponent("playback.json"),options:.atomic)
}
let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.maximumSize = CGSize(width: 1280, height: 800)
generator.requestedTimeToleranceBefore = CMTime(seconds: 0.044, preferredTimescale: 1000)
generator.requestedTimeToleranceAfter = generator.requestedTimeToleranceBefore
let requested = CommandLine.arguments.dropFirst(2).compactMap { Double($0) }
let frames = requested.isEmpty ? (0..<10).map { (Double($0)+0.45) * duration / 10.0 } : requested
for (i, second) in frames.enumerated() {
  var stamp = CMTime.zero
  let frame = try generator.copyCGImage(at: CMTime(seconds: second, preferredTimescale: 1000), actualTime: &stamp)
  let name = String(format: "still-%02d.jpg",i)
  let path = out.appendingPathComponent(name)
  guard let dest = CGImageDestinationCreateWithURL(path as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { failed("Image output failed") }
  CGImageDestinationAddImage(dest,frame,[kCGImageDestinationLossyCompressionQuality:0.94] as CFDictionary)
  guard CGImageDestinationFinalize(dest) else { failed("Unable to save a verification frame") }
  print(name,String(format:"%.3f s",stamp.seconds))
}
